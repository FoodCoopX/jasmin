"""Admitting a member confirms their pending coop shares, by whichever path
the admission comes: the member confirm, a confirmed subscription, or an
accepted office invitation."""

from __future__ import annotations

from unittest import mock

import pytest

from apps.authz.roles import Role
from apps.commissioning.models import CoopShare
from apps.commissioning.services.member_service import MemberService
from apps.commissioning.tests.factories import (
    CoopShareFactory,
    JasminUserFactory,
    MemberFactory,
    SubscriptionFactory,
)
from apps.shared.invitations import accept_invitation, create_user_with_invitation


def _applicant_with_a_pending_share():
    member = MemberFactory(
        user=None,
        email="applicant@example.org",
        admin_confirmed=False,
        is_trial=False,
    )
    share = CoopShareFactory(member=member, admin_confirmed=False)
    return member, share


def _assert_admitted_with_the_share(member, share: CoopShare) -> None:
    member.refresh_from_db()
    share.refresh_from_db()
    assert member.admin_confirmed is True
    assert share.admin_confirmed is True


@pytest.mark.django_db
class TestAdmissionConfirmsPendingCoopShares:
    def test_the_member_confirm(self, tenant):
        office = JasminUserFactory(roles=[Role.OFFICE])
        member, share = _applicant_with_a_pending_share()

        MemberService().confirm_and_notify(member, admin_user=office)

        _assert_admitted_with_the_share(member, share)

    def test_a_subscription_confirmed_before_the_member(self, tenant):
        office = JasminUserFactory(roles=[Role.OFFICE])
        member, share = _applicant_with_a_pending_share()
        subscription = SubscriptionFactory(member=member)

        subscription.confirm(admin_user=office, save=True)

        _assert_admitted_with_the_share(member, share)

    def test_an_accepted_office_invitation(self, tenant):
        office = JasminUserFactory(roles=[Role.OFFICE])
        member, share = _applicant_with_a_pending_share()
        with mock.patch("apps.shared.invitations._send_invitation_email"):
            _user, invitation = create_user_with_invitation(
                email=member.email,
                first_name="Pat",
                last_name="Pending",
                roles=[Role.MEMBER],
                member=member,
                created_by=office,
            )

        accept_invitation(token=str(invitation.token), password="N3wPass!Long123")

        _assert_admitted_with_the_share(member, share)
