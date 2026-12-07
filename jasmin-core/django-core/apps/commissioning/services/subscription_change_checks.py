"""What ``Subscription.clean`` checks against the stored row: a confirmed
subscription keeps its share type variation, and its term lies within that
variation and is covered by its default delivery station day. A confirmed
additional share is covered by confirmed base shares.

The window checks judge a new subscription, a confirm (which builds its
deliveries), another variation or station day, an earlier start and a later
end. A save that shortens the term or touches other fields — a cancel, a
reject — keeps working on a stored row that already breaks them, or whose
station day was closed under it later.
"""

from __future__ import annotations

import datetime
from typing import TYPE_CHECKING

from ..errors import SubscriptionOutsideShareTypeVariation, SubscriptionVariationLocked
from .additional_share_policy import assert_confirmed_base_covers
from .subscription_service import SubscriptionService
from .variation_windows import sides_outside_variation

if TYPE_CHECKING:
    from ..models import Subscription


def refuse_invalid_change(subscription: Subscription) -> None:
    from ..models import Subscription

    # A missing start or variation is the field check's to report.
    if subscription.valid_from is None or subscription.share_type_variation_id is None:
        return
    stored = (
        None
        if subscription._state.adding
        else Subscription.objects.filter(pk=subscription.pk)
        .values(
            "share_type_variation_id",
            "default_delivery_station_day_id",
            "valid_from",
            "valid_until",
            "admin_confirmed",
        )
        .first()
    )
    if stored is None or (
        subscription.admin_confirmed and not stored["admin_confirmed"]
    ):
        _refuse_outside_variation(subscription, start=True, end=True)
        _refuse_station_day_gap(subscription)
        if subscription.admin_confirmed:
            assert_confirmed_base_covers(subscription)
        return

    variation_changed = (
        subscription.share_type_variation_id != stored["share_type_variation_id"]
    )
    # Once confirmed, its Shares and ShareDeliveries are keyed by the variation;
    # an unconfirmed draft (an auto-renewal under review, say) may still move.
    if variation_changed and subscription.admin_confirmed:
        raise SubscriptionVariationLocked(
            "Cannot change a confirmed subscription's share_type_variation; "
            "create a new subscription instead.",
            field="share_type_variation",
        )
    starts_earlier = subscription.valid_from < stored["valid_from"]
    ends_later = _later(subscription.valid_until, stored["valid_until"])
    _refuse_outside_variation(
        subscription,
        start=variation_changed or starts_earlier,
        end=variation_changed or ends_later,
    )
    station_day_changed = (
        subscription.default_delivery_station_day_id
        != stored["default_delivery_station_day_id"]
    )
    if station_day_changed or starts_earlier or ends_later:
        _refuse_station_day_gap(subscription)


def _later(date: datetime.date | None, than: datetime.date | None) -> bool:
    """Whether ``date`` lies after ``than``, an open end lying after all."""
    if date is None:
        return than is not None
    return than is not None and date > than


def _refuse_outside_variation(
    subscription: Subscription, *, start: bool, end: bool
) -> None:
    variation = subscription.share_type_variation
    outside = sides_outside_variation(
        variation, subscription.valid_from, subscription.valid_until
    )
    if start and "valid_from" in outside:
        raise SubscriptionOutsideShareTypeVariation(
            f"The subscription starts ({subscription.valid_from}) outside its "
            f"share type variation ({variation.valid_from} – "
            f"{variation.valid_until or 'open'}).",
            field="valid_from",
        )
    if end and "valid_until" in outside:
        raise SubscriptionOutsideShareTypeVariation(
            f"The subscription ends ({subscription.valid_until}) after its "
            f"share type variation ({variation.valid_until}).",
            field="valid_until",
        )


def _refuse_station_day_gap(subscription: Subscription) -> None:
    SubscriptionService.assert_delivery_station_day_covers_subscription(
        delivery_station_day=subscription.default_delivery_station_day,
        valid_from=subscription.valid_from,
        valid_until=subscription.valid_until,
    )
