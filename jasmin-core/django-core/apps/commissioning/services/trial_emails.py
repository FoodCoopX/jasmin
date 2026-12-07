"""The emails a member gets about a trial subscription: one when the office
confirms it, and a reminder in its last week that it ends.

Both go out as member-lifecycle emails (:func:`schedule_member_email`), so
onboarding mode, in which the office enters subscriptions that are already
running, suppresses them.
"""

from __future__ import annotations

import logging
from datetime import date, timedelta
from typing import TYPE_CHECKING

from django.db.models import Exists, F, OuterRef, QuerySet
from django.utils import timezone

from apps.shared.display_formats import DisplayFormats

from ..models import Subscription

if TYPE_CHECKING:
    from apps.shared.tenants.models import Tenant

logger = logging.getLogger(__name__)

# How many days before a trial's last day the reminder goes out: a trial ends
# on a Sunday, so the reminder comes on the Monday of its last week.
TRIAL_END_REMINDER_DAYS = 6


def _context(
    subscription: Subscription,
    *,
    tenant_name: str,
    portal_url: str,
    formats: DisplayFormats,
) -> dict[str, object]:
    # Plain scalars only: never hand a live ORM instance to the tenant-editable
    # email renderer.
    return {
        "tenant_name": tenant_name,
        "member": {"first_name": subscription.member.first_name or ""},
        "share_type_name": subscription.share_type_variation.share_type.name or "",
        "valid_from": formats.format_date(subscription.valid_from),
        "valid_until": formats.format_date(subscription.valid_until),
        "portal_url": portal_url,
    }


def send_trial_started_email(subscription: Subscription) -> None:
    """Tell the member, once the office has confirmed their trial
    subscription, which share they try and from when until when. Sent on
    commit; nothing for a member without an email address."""
    if not subscription.is_trial or not subscription.member.email:
        return
    from apps.shared.tenant_urls import frontend_base_url, tenant_name

    from .member_email import schedule_member_email

    schedule_member_email(
        subscription.member,
        slug="commissioning.trial_subscription_started",
        context=_context(
            subscription,
            tenant_name=tenant_name(),
            portal_url=frontend_base_url(),
            formats=DisplayFormats.current(),
        ),
        logger=logger,
        log_error_event="trial_subscription_started.email_failed",
        log_not_sent_event="trial_subscription_started.email_not_sent",
    )


def trials_due_for_end_reminder(today: date) -> QuerySet[Subscription]:
    """The confirmed trial subscriptions that end within the reminder window
    and whose member hasn't been reminded yet. Left out:
    a cancelled trial, which ends anyway; a member who has left, or has
    already applied for a later subscription the office hasn't rejected, who
    needs no nudge. A trial of one week gets no reminder, since the email on
    its confirmation already named its last day."""
    later_subscription = Subscription.objects.filter(
        member_id=OuterRef("member_id"),
        valid_from__gt=OuterRef("valid_until"),
        cancelled_at__isnull=True,
        admin_rejected_at__isnull=True,
    )
    return (
        Subscription.objects.filter(
            is_trial=True,
            admin_confirmed=True,
            cancelled_at__isnull=True,
            trial_end_reminder_sent_at__isnull=True,
            # Starts before its own last week: a one-week trial never does.
            valid_from__lt=F("valid_until") - timedelta(days=TRIAL_END_REMINDER_DAYS),
            valid_until__gte=today,
            valid_until__lte=today + timedelta(days=TRIAL_END_REMINDER_DAYS),
            member__email__isnull=False,
            member__cancelled_at__isnull=True,
            member__is_active=True,
        )
        .exclude(member__email="")
        .exclude(Exists(later_subscription))
        .select_related("member__user", "share_type_variation__share_type")
    )


def send_trial_end_reminders(today: date, tenant: Tenant) -> int:
    """Remind every member of ``tenant`` whose trial subscription ends within
    the window, once per subscription. Runs under the tenant's
    ``schema_context``, where the connection knows only the schema name, so the
    name, formats, portal link and fallback language come from ``tenant``.
    Returns how many reminders were scheduled."""
    from apps.shared.tenant_urls import frontend_base_url

    from .member_email import schedule_member_email

    tenant_name = tenant.name
    portal_url = frontend_base_url(tenant)
    formats = DisplayFormats.of(tenant)
    count = 0
    for subscription in trials_due_for_end_reminder(today):
        subscription_id = subscription.pk

        def stamp_reminder_sent(subscription_id: str = subscription_id) -> None:
            Subscription.objects.filter(pk=subscription_id).update(
                trial_end_reminder_sent_at=timezone.now()
            )

        member = subscription.member
        member_language = member.user.user_language if member.user else None
        schedule_member_email(
            member,
            slug="commissioning.trial_subscription_ending",
            context=_context(
                subscription,
                tenant_name=tenant_name,
                portal_url=portal_url,
                formats=formats,
            ),
            language=member_language or tenant.tenant_language or None,
            logger=logger,
            log_error_event="trial_subscription_ending.email_failed",
            log_not_sent_event="trial_subscription_ending.email_not_sent",
            post_send_callback=stamp_reminder_sent,
        )
        count += 1
    return count
