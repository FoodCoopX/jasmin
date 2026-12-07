"""The trial-subscription emails: one when the office confirms a trial, and a
reminder in its last week, once per subscription."""

from __future__ import annotations

import datetime
from unittest.mock import patch

import pytest
import time_machine
from django.test import TestCase

from apps.commissioning.models import Subscription
from apps.commissioning.services.subscription_service import SubscriptionService
from apps.commissioning.services.trial_emails import (
    send_trial_end_reminders,
    send_trial_started_email,
    trials_due_for_end_reminder,
)
from apps.commissioning.tests.factories import (
    DeliveryStationDayFactory,
    JasminUserFactory,
    MemberFactory,
    PaymentCycleFactory,
    SharesDeliveryDayFactory,
    ShareTypeVariationFactory,
    SubscriptionFactory,
)

# A Monday; the trials below end on the Sunday six days later.
TODAY = datetime.date(2026, 6, 22)
LAST_DAY = datetime.date(2026, 6, 28)

_SEND = "apps.shared.tenants.email_service.EmailService.send_email"


@pytest.fixture(autouse=True)
def _freeze_clock():
    with time_machine.travel(datetime.datetime(2026, 6, 22, 12, 0), tick=False):
        yield


def _trial(**overrides) -> Subscription:
    fields = {
        "is_trial": True,
        "admin_confirmed": True,
        "valid_from": datetime.date(2026, 6, 1),
        "valid_until": LAST_DAY,
        "member": MemberFactory(email="trial@example.org"),
    }
    fields.update(overrides)
    return SubscriptionFactory(**fields)


@pytest.mark.django_db
class TestTrialsDueForEndReminder:
    def test_a_confirmed_trial_in_its_last_week_is_due(self, tenant):
        trial = _trial()

        assert list(trials_due_for_end_reminder(TODAY)) == [trial]

    @pytest.mark.parametrize(
        "overrides",
        [
            pytest.param(
                {"valid_until": datetime.date(2026, 7, 5)}, id="ends_next_week"
            ),
            pytest.param(
                {"valid_until": datetime.date(2026, 6, 21)}, id="already_ended"
            ),
            pytest.param({"admin_confirmed": False}, id="unconfirmed"),
            pytest.param({"is_trial": False}, id="not_a_trial"),
            pytest.param(
                {
                    "trial_end_reminder_sent_at": datetime.datetime(
                        2026, 6, 22, 7, 0, tzinfo=datetime.UTC
                    )
                },
                id="already_reminded",
            ),
            pytest.param(
                {
                    "cancelled_at": datetime.datetime(
                        2026, 6, 10, 9, 0, tzinfo=datetime.UTC
                    )
                },
                id="cancelled",
            ),
        ],
    )
    def test_others_are_not(self, tenant, overrides):
        _trial(**overrides)

        assert list(trials_due_for_end_reminder(TODAY)) == []

    def test_a_member_without_an_email_address_is_left_out(self, tenant):
        _trial(member=MemberFactory(email=None))

        assert list(trials_due_for_end_reminder(TODAY)) == []

    def test_a_one_week_trial_is_left_out_on_every_day_of_its_week(self, tenant):
        _trial(valid_from=TODAY)

        for day in range(7):
            today = TODAY + datetime.timedelta(days=day)
            assert list(trials_due_for_end_reminder(today)) == []

    @pytest.mark.parametrize(
        "member_fields",
        [
            pytest.param(
                {
                    "cancelled_at": datetime.datetime(
                        2026, 6, 10, 9, 0, tzinfo=datetime.UTC
                    )
                },
                id="cancelled",
            ),
            pytest.param({"is_active": False}, id="deactivated"),
        ],
    )
    def test_a_member_who_has_left_is_left_out(self, tenant, member_fields):
        _trial(member=MemberFactory(email="trial@example.org", **member_fields))

        assert list(trials_due_for_end_reminder(TODAY)) == []

    @pytest.mark.parametrize(
        ("later_fields", "reminded"),
        [
            pytest.param({}, False, id="applied"),
            pytest.param(
                {
                    "admin_rejected_at": datetime.datetime(
                        2026, 6, 15, 9, 0, tzinfo=datetime.UTC
                    )
                },
                True,
                id="rejected",
            ),
        ],
    )
    def test_a_later_subscription_holds_the_reminder_back_unless_rejected(
        self, tenant, later_fields, reminded
    ):
        trial = _trial()
        SubscriptionFactory(
            member=trial.member,
            share_type_variation=trial.share_type_variation,
            payment_cycle=trial.payment_cycle,
            default_delivery_station_day=trial.default_delivery_station_day,
            valid_from=datetime.date(2026, 6, 29),
            valid_until=datetime.date(2027, 6, 27),
            **later_fields,
        )

        assert list(trials_due_for_end_reminder(TODAY)) == ([trial] if reminded else [])


@pytest.mark.django_db
class TestSendTrialEndReminders:
    def test_reminds_once_and_stamps_the_subscription(self, tenant):
        trial = _trial()

        with patch(_SEND, return_value=True) as send:
            with TestCase.captureOnCommitCallbacks(execute=True):
                assert send_trial_end_reminders(TODAY, tenant) == 1
            with TestCase.captureOnCommitCallbacks(execute=True):
                assert send_trial_end_reminders(TODAY, tenant) == 0

        send.assert_called_once()
        assert (
            send.call_args.kwargs["slug"] == "commissioning.trial_subscription_ending"
        )
        assert send.call_args.kwargs["context"]["valid_until"]
        trial.refresh_from_db()
        assert trial.trial_end_reminder_sent_at is not None

    def test_a_failed_send_leaves_the_reminder_due(self, tenant):
        trial = _trial()

        with patch(_SEND, return_value=False):
            with TestCase.captureOnCommitCallbacks(execute=True):
                send_trial_end_reminders(TODAY, tenant)

        trial.refresh_from_db()
        assert trial.trial_end_reminder_sent_at is None


@pytest.mark.django_db
class TestTrialStartedEmail:
    def test_confirming_a_trial_subscription_tells_the_member(self, tenant):
        member = MemberFactory(email="trial@example.org")
        station_day = DeliveryStationDayFactory(
            delivery_day=SharesDeliveryDayFactory(day_number=2)
        )
        subscription = SubscriptionService().create_bare_subscription(
            {
                "member": member.pk,
                "share_type_variation": ShareTypeVariationFactory().pk,
                "valid_from": datetime.date(2026, 6, 22),
                "valid_until": datetime.date(2026, 7, 19),
                "quantity": 1,
                "payment_cycle": PaymentCycleFactory(),
                "default_delivery_station_day": station_day,
                "price_per_delivery": "10.00",
                "is_trial": True,
            }
        )

        with patch(_SEND, return_value=True) as send:
            with TestCase.captureOnCommitCallbacks(execute=True):
                subscription.confirm(admin_user=JasminUserFactory(), save=True)

        slugs = [call.kwargs["slug"] for call in send.call_args_list]
        assert "commissioning.trial_subscription_started" in slugs

    def test_a_regular_subscription_sends_nothing(self, tenant):
        subscription = SubscriptionFactory(
            member=MemberFactory(email="full@example.org"), is_trial=False
        )

        with patch(_SEND, return_value=True) as send:
            with TestCase.captureOnCommitCallbacks(execute=True):
                send_trial_started_email(subscription)

        send.assert_not_called()


@pytest.mark.django_db
def test_the_daily_task_writes_in_the_name_and_language_of_the_tenant(tenant):
    """The sweep runs under ``schema_context``, where the connection carries
    only the schema name."""
    from apps.commissioning.tasks import daily_trial_end_reminders

    tenant.tenant_language = "de"
    tenant.save(update_fields=["tenant_language"])
    _trial()

    with patch(_SEND, return_value=True) as send:
        with TestCase.captureOnCommitCallbacks(execute=True):
            daily_trial_end_reminders.call_local()

    send.assert_called_once()
    assert tenant.name
    assert send.call_args.kwargs["context"]["tenant_name"] == tenant.name
    assert send.call_args.kwargs["language"] == "de"


@pytest.mark.django_db
def test_a_member_with_a_login_gets_the_reminder_in_its_language(tenant):
    tenant.tenant_language = "de"
    _trial(
        member=MemberFactory(
            email="trial@example.org",
            user=JasminUserFactory(user_language="en"),
        )
    )

    with patch(_SEND, return_value=True) as send:
        with TestCase.captureOnCommitCallbacks(execute=True):
            send_trial_end_reminders(TODAY, tenant)

    assert send.call_args.kwargs["language"] == "en"
