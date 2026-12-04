"""What a member may change on one of their own deliveries, and until when.

From their page a member takes a joker or a donation joker on an upcoming
delivery, gives one back, or moves the delivery to another station day, up to
and including ``member_changes_deadline_days_before_delivery`` days before the
delivery date. The share type's joker allowance is a hard limit here, while the
office grid writes the same flags without one. These checks only decide whether
the change may happen; ``ShareDeliveryViewSet.perform_update`` then applies it
with the station day's window and capacity, a cross-day move's Share, billing
and the recompute.
"""

from __future__ import annotations

import datetime
from typing import TYPE_CHECKING, Any

from django.utils import timezone

from core.tenant_db import connection

from ..errors import (
    DonationJokerAllowanceUsedUp,
    DonationJokersNotAvailable,
    JokerAllowanceUsedUp,
    JokersNotAvailable,
    MemberChangeDeadlinePassed,
    MemberStationChangeNotAllowed,
    MemberStationInactive,
)
from ..utils.iso_week_utils import share_delivery_date, week_day_to_date

if TYPE_CHECKING:
    from apps.shared.tenants.models import TenantSettings

    from ..models import DeliveryStationDay, ShareDelivery


def member_change_settings() -> TenantSettings:
    """The tenant's current settings; the model's defaults while it has none."""
    from apps.shared.tenants.models import TenantSettings

    return TenantSettings.get_current_settings(connection.tenant) or TenantSettings()


def member_change_deadline(
    share_delivery: ShareDelivery, deadline_days: int | None
) -> datetime.date | None:
    """The last day a member may change ``share_delivery``: its delivery date
    less ``deadline_days``. ``None`` without a number of days or when the
    delivery date can't be resolved."""
    delivery_date = share_delivery_date(share_delivery)
    if deadline_days is None or delivery_date is None:
        return None
    return delivery_date - datetime.timedelta(days=deadline_days)


def refuse_member_change(
    share_delivery: ShareDelivery,
    changes: dict[str, Any],
    settings: TenantSettings,
) -> None:
    """Raise unless a member may make ``changes`` (the validated request) to
    ``share_delivery`` today.

    Call it inside the transaction that saves the change: the joker count locks
    the subscription's row, so two requests can't both take its last joker.
    """
    target_station_day = changes.get("delivery_station_day")
    # ``apply_to_future`` moves the following weeks to this delivery's station
    # day, so it is a station change even when this week's stays.
    moves_station = bool(changes.get("apply_to_future")) or (
        target_station_day is not None
        and target_station_day.pk != share_delivery.delivery_station_day_id
    )
    _refuse_past_deadline(
        share_delivery,
        target_station_day if moves_station else None,
        settings.member_changes_deadline_days_before_delivery,
    )
    if moves_station and not settings.allows_delivery_station_change:
        raise MemberStationChangeNotAllowed()
    # Share planning, the tours and the pickup lists leave an inactive station
    # out, so a box moved there would never be packed.
    station_day_after = target_station_day or share_delivery.delivery_station_day
    if (
        moves_station
        and station_day_after is not None
        and not station_day_after.delivery_station.is_active
    ):
        raise MemberStationInactive()

    share_type = share_delivery.share.share_type_variation.share_type
    if changes.get("joker_taken") and not share_delivery.joker_taken:
        if not settings.uses_jokers or share_type.amount_of_jokers <= 0:
            raise JokersNotAvailable()
        taken = _taken_count(share_delivery, "joker_taken")
        if taken >= share_type.amount_of_jokers:
            raise JokerAllowanceUsedUp(taken=taken, allowed=share_type.amount_of_jokers)
    if changes.get("donation_joker_taken") and not share_delivery.donation_joker_taken:
        # Donation jokers are a part of the joker system.
        offered = settings.uses_jokers and settings.uses_donation_jokers
        if not offered or share_type.amount_of_donation_jokers <= 0:
            raise DonationJokersNotAvailable()
        taken = _taken_count(share_delivery, "donation_joker_taken")
        if taken >= share_type.amount_of_donation_jokers:
            raise DonationJokerAllowanceUsedUp(
                taken=taken, allowed=share_type.amount_of_donation_jokers
            )


def _refuse_past_deadline(
    share_delivery: ShareDelivery,
    target_station_day: DeliveryStationDay | None,
    deadline_days: int,
) -> None:
    """A move to a station day on another weekday lands on that day of the same
    week, so the earlier of the two days sets the deadline: a member may not
    move a delivery onto a day that is already past its own."""
    deadline = member_change_deadline(share_delivery, deadline_days)
    share = share_delivery.share
    if (
        deadline is not None
        and target_station_day is not None
        and target_station_day.delivery_day_id != share.delivery_day_id
    ):
        target_date = week_day_to_date(
            share.year,
            share.delivery_week,
            target_station_day.delivery_day.day_number,
        )
        deadline = min(deadline, target_date - datetime.timedelta(days=deadline_days))
    if deadline is None or timezone.localdate() > deadline:
        raise MemberChangeDeadlinePassed(deadline=deadline)


def _taken_count(share_delivery: ShareDelivery, flag: str) -> int:
    """How many of the subscription's deliveries carry ``flag``, counted under
    a lock on the subscription's row."""
    from ..models import ShareDelivery, Subscription

    if share_delivery.subscription_id is None:
        return 0
    Subscription.objects.select_for_update().get(pk=share_delivery.subscription_id)
    return ShareDelivery.objects.filter(
        subscription_id=share_delivery.subscription_id, **{flag: True}
    ).count()
