"""A session ends ``SESSION_MAX_AGE`` after its sign-in however often it is
refreshed; a blacklisted refresh token sent again later ends its sign-in;
and a role that comes to require 2FA ends the password-only
sessions of those without a device."""

from __future__ import annotations

import datetime
from datetime import timedelta

import jwt
import pytest
import time_machine
from django.conf import settings
from django_otp.plugins.otp_totp.models import TOTPDevice
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.errors import InvalidToken
from apps.accounts.services import (
    blacklist_refresh,
    issue_post_two_factor_tokens,
    refresh_access_token,
    revoke_all_sessions,
)
from apps.accounts.services.auth_service import AUTH_TIME_CLAIM, SESSION_ID_CLAIM
from apps.commissioning.tests.factories import JasminUserFactory

pytestmark = pytest.mark.django_db

SIGNED_IN = datetime.datetime(2026, 3, 2, 9, 0, tzinfo=datetime.UTC)


def _sign_in(user, tenant) -> str:
    return issue_post_two_factor_tokens(user=user, tenant=tenant).refresh


def _refresh(token: str, tenant) -> str:
    return refresh_access_token(refresh_token=token, tenant_schema=tenant.schema_name)[
        "refresh"
    ]


class TestSessionMaxAge:
    def test_refreshing_never_carries_a_session_past_its_max_age(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            token = _sign_in(user, tenant)
        # Every rotation restarts the token's own 7 days; the sign-in stays.
        for day in range(5, 31, 5):
            with time_machine.travel(SIGNED_IN + timedelta(days=day), tick=False):
                token = _refresh(token, tenant)

        with time_machine.travel(SIGNED_IN + timedelta(days=31), tick=False):
            with pytest.raises(InvalidToken):
                _refresh(token, tenant)

    def test_a_token_without_a_sign_in_time_counts_from_its_first_refresh(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            minted = RefreshToken(_sign_in(user, tenant))
            del minted[AUTH_TIME_CLAIM]
            old_token = str(minted)
        first_refresh = SIGNED_IN + timedelta(days=3)

        with time_machine.travel(first_refresh, tick=False):
            rotated = RefreshToken(_refresh(old_token, tenant))

        assert rotated[AUTH_TIME_CLAIM] == int(first_refresh.timestamp())


class TestRefreshTokenReplay:
    def test_an_old_token_sent_again_ends_its_sign_in(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            copied = _sign_in(user, tenant)
            other_device = _sign_in(user, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            current = _refresh(copied, tenant)

        with time_machine.travel(SIGNED_IN + timedelta(minutes=10), tick=False):
            with pytest.raises(InvalidToken):
                _refresh(copied, tenant)
            # Whoever rotated first loses the session too.
            with pytest.raises(InvalidToken):
                _refresh(current, tenant)
            assert _refresh(other_device, tenant)

    def test_a_token_without_a_sign_in_id_is_only_refused(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            minted = RefreshToken(_sign_in(user, tenant))
            del minted[SESSION_ID_CLAIM]
            old_token = str(minted)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            current = _refresh(old_token, tenant)

        with time_machine.travel(SIGNED_IN + timedelta(minutes=10), tick=False):
            with pytest.raises(InvalidToken):
                _refresh(old_token, tenant)
            assert RefreshToken(_refresh(current, tenant))[SESSION_ID_CLAIM]

    def test_a_tab_that_raced_another_ends_nothing(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            raced = _sign_in(user, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            current = _refresh(raced, tenant)

        with time_machine.travel(
            SIGNED_IN + timedelta(minutes=1, seconds=1), tick=False
        ):
            with pytest.raises(InvalidToken):
                _refresh(raced, tenant)
            assert _refresh(current, tenant)

    def test_a_token_of_a_session_already_ended_ends_nothing_more(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            old = _sign_in(user, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            _refresh(old, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=2), tick=False):
            revoke_all_sessions(user)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=3), tick=False):
            after_the_reset = _sign_in(user, tenant)

        with time_machine.travel(SIGNED_IN + timedelta(minutes=10), tick=False):
            with pytest.raises(InvalidToken):
                _refresh(old, tenant)
            assert _refresh(after_the_reset, tenant)


def _payload(token: str) -> dict:
    return jwt.decode(token, options={"verify_signature": False})


def _re_signed(token: str, **changes) -> str:
    return jwt.encode(
        {**_payload(token), **changes},
        settings.SIMPLE_JWT["SIGNING_KEY"],
        algorithm="HS256",
    )


class TestReplayGuards:
    """Only a genuine refresh token of this tenant ends anyone's sessions: a
    forged or foreign token, or one sent where no tenant resolved, is just
    refused."""

    @pytest.mark.parametrize(
        ("variant", "tenant_resolved"),
        [
            pytest.param(
                lambda token: jwt.encode(
                    _payload(token),
                    "another-signing-key-of-a-sound-length-0123",
                    algorithm="HS256",
                ),
                True,
                id="signed_with_another_key",
            ),
            pytest.param(
                lambda token: _re_signed(token, tenant_id="another_tenant"),
                True,
                id="another_tenants_token",
            ),
            pytest.param(
                lambda token: _re_signed(token, token_type="access"),
                True,
                id="an_access_token",
            ),
            pytest.param(lambda token: token, False, id="no_tenant_resolved"),
        ],
    )
    def test_it_ends_nothing(self, tenant, variant, tenant_resolved):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            copied = _sign_in(user, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            current = _refresh(copied, tenant)

        with time_machine.travel(SIGNED_IN + timedelta(minutes=10), tick=False):
            with pytest.raises(InvalidToken):
                refresh_access_token(
                    refresh_token=variant(copied),
                    tenant_schema=tenant.schema_name if tenant_resolved else None,
                )
            assert _refresh(current, tenant)

    def test_a_token_logged_out_of_and_sent_later_ends_only_its_sign_in(self, tenant):
        user = JasminUserFactory()
        with time_machine.travel(SIGNED_IN, tick=False):
            logged_out = _sign_in(user, tenant)
            other_device = _sign_in(user, tenant)
        with time_machine.travel(SIGNED_IN + timedelta(minutes=1), tick=False):
            blacklist_refresh(logged_out)

        with time_machine.travel(SIGNED_IN + timedelta(minutes=10), tick=False):
            with pytest.raises(InvalidToken):
                _refresh(logged_out, tenant)
            assert _refresh(other_device, tenant)


class TestTwoFactorMandateOnRefresh:
    def test_a_role_that_requires_it_ends_a_password_only_session(
        self, tenant, settings
    ):
        user = JasminUserFactory(roles=["admin"])
        token = _sign_in(user, tenant)
        settings.TWO_FACTOR_REQUIRED_ROLES = ["admin"]

        with pytest.raises(InvalidToken):
            _refresh(token, tenant)

    def test_a_session_of_a_user_with_a_device_goes_on(self, tenant, settings):
        user = JasminUserFactory(roles=["admin"])
        TOTPDevice.objects.create(user=user, name="default", confirmed=True)
        token = _sign_in(user, tenant)
        settings.TWO_FACTOR_REQUIRED_ROLES = ["admin"]

        assert _refresh(token, tenant)
