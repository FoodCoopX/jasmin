"""Migration 0008 moves every authenticator and unused recovery code out of
django-otp's plaintext tables into the encrypted ones, and empties the old
tables; a user signs in afterwards exactly as before."""

from __future__ import annotations

import datetime
import importlib
import time
from types import SimpleNamespace

import pytest
import time_machine
from django.apps import apps
from django.db import connection
from django_otp.oath import totp
from django_otp.plugins.otp_static.models import StaticDevice, StaticToken
from django_otp.plugins.otp_totp.models import TOTPDevice

from apps.accounts.errors import TwoFactorInvalidCode
from apps.accounts.models import RecoveryCode, TwoFactorDevice
from apps.accounts.services import two_factor_service
from apps.commissioning.tests.factories import JasminUserFactory

pytestmark = pytest.mark.django_db

migration = importlib.import_module(
    "apps.accounts.migrations.0008_move_two_factor_devices"
)

KEY = "3132333435363738393031323334353637383930"
OTHER_KEY = "ab" * 20


@pytest.fixture(autouse=True)
def frozen_clock():
    with time_machine.travel(datetime.datetime(2026, 11, 2, 12, 0), tick=False):
        yield


@pytest.fixture(autouse=True)
def empty_tables(tenant):
    TwoFactorDevice.objects.all().delete()
    StaticDevice.objects.all().delete()
    TOTPDevice.objects.all().delete()


@pytest.fixture(autouse=True)
def no_emails(monkeypatch):
    monkeypatch.setattr(two_factor_service, "_send_enrolment_email", lambda user: None)


def _move() -> None:
    migration.move_two_factor_devices(apps, SimpleNamespace(connection=connection))


def _code(key: str = KEY) -> str:
    return format(totp(bytes.fromhex(key), step=30, digits=6), "06d")


def _old_device(user, **fields) -> TOTPDevice:
    fields = {"name": "phone", "confirmed": True, "key": KEY, **fields}
    return TOTPDevice.objects.create(user=user, **fields)


def _old_recovery_codes(user, *tokens, confirmed=True) -> None:
    device = StaticDevice.objects.create(
        user=user, name="recovery", confirmed=confirmed
    )
    for token in tokens:
        StaticToken.objects.create(device=device, token=token)


class TestMoveTwoFactorDevices:
    def test_the_authenticator_keeps_working(self, tenant):
        user = JasminUserFactory()
        last_used = datetime.datetime(2026, 10, 1, tzinfo=datetime.UTC)
        failed = datetime.datetime(2026, 11, 2, 8, 0, tzinfo=datetime.UTC)
        _old_device(
            user,
            drift=1,
            throttling_failure_count=2,
            throttling_failure_timestamp=failed,
            last_used_at=last_used,
        )

        _move()

        device = TwoFactorDevice.objects.get(user=user)
        assert device.key == KEY
        assert device.confirmed is True
        assert device.drift == 1
        assert device.throttling_failure_count == 2
        assert device.throttling_failure_timestamp == failed
        assert device.last_used_at == last_used
        assert two_factor_service.verify_code(user=user, code=_code())

    def test_the_code_used_before_the_move_is_refused(self, tenant):
        user = JasminUserFactory()
        _old_device(user, last_t=int(time.time()) // 30)

        _move()

        with pytest.raises(TwoFactorInvalidCode):
            two_factor_service.verify_code(user=user, code=_code())

    def test_each_unused_recovery_code_works_once(self, tenant):
        user = JasminUserFactory()
        _old_device(user)
        _old_recovery_codes(user, "aaaabbbb", "ccccdddd")

        _move()

        assert two_factor_service.status_for_user(user).recovery_codes_remaining == 2
        assert two_factor_service.verify_code(user=user, code="aaaabbbb")
        assert two_factor_service.status_for_user(user).recovery_codes_remaining == 1

    def test_codes_without_a_confirmed_authenticator_are_dropped(self, tenant):
        user = JasminUserFactory()
        _old_device(user, confirmed=False)
        _old_recovery_codes(user, "aaaabbbb")
        other = JasminUserFactory()
        _old_device(other)
        _old_recovery_codes(other, "eeeeffff", confirmed=False)

        _move()

        assert not RecoveryCode.objects.exists()

    def test_a_pending_enrolment_can_still_be_confirmed(self, tenant):
        user = JasminUserFactory()
        _old_device(user, confirmed=False)

        _move()

        result = two_factor_service.confirm_enrollment(user=user, code=_code())
        assert len(result.recovery_codes) == 10
        assert two_factor_service.has_two_factor(user)

    def test_only_the_device_the_code_reached_is_kept(self, tenant):
        user = JasminUserFactory()
        _old_device(user)
        _old_device(user, key=OTHER_KEY)

        _move()

        assert list(TwoFactorDevice.objects.values_list("key", flat=True)) == [KEY]

    def test_the_old_tables_are_emptied_and_the_secrets_encrypted(self, tenant):
        user = JasminUserFactory()
        _old_device(user)
        _old_recovery_codes(user, "aaaabbbb")

        _move()

        assert not TOTPDevice.objects.exists()
        assert not StaticDevice.objects.exists()
        assert not StaticToken.objects.exists()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT key FROM accounts_twofactordevice"
                " UNION ALL SELECT code FROM accounts_recoverycode"
            )
            stored = [row[0] for row in cursor.fetchall()]
        assert len(stored) == 2
        assert all(value.startswith("gAAAAA") for value in stored)

    def test_empty_tables_are_left_alone(self, tenant):
        _move()

        assert not TwoFactorDevice.objects.exists()
