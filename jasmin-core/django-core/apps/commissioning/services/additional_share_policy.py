"""Guard: an additional share ("Zusatz") requires a co-timed base share.

An additional ``share_type_variation`` (its ``ShareType.is_additional_share_type``
is True) is physically packed INTO a base box, so a member may only subscribe to
one while they hold non-additional (base) shares covering the additional share's
whole period; a base and its renewal cover it together. A create or draft edit
may lean on a draft base, so a member can sign up for both at once; a confirm
needs confirmed bases, and cancelling a base cancels the additional shares it
leaves uncovered (``SubscriptionService.cancel_subscription``).
"""

from __future__ import annotations

import datetime
from typing import Any

from django.db.models import QuerySet

from ..errors import (
    AdditionalShareBaseNotConfirmed,
    AdditionalShareExceedsBase,
    AdditionalShareRequiresBase,
    ShareTypeAdditionalFlagLocked,
)
from ..models import ShareType, ShareTypeVariation, Subscription
from .subscription_term import effective_term_end


def base_coverage_end(
    member_id, start: datetime.date, *, confirmed_only: bool
) -> datetime.date | None:
    """The last day the member's base shares cover without a gap, counting from
    ``start``; ``None`` when none is running on ``start``, ``datetime.date.max``
    when the coverage never ends.

    A base counts unless the office rejected it; with ``confirmed_only``, only a
    confirmed one does. A cancelled base counts up to its cancellation's
    effective date.
    """
    return coverage_end(base_terms(member_id, confirmed_only=confirmed_only), start)


def base_terms(
    member_id, *, confirmed_only: bool
) -> list[tuple[datetime.date, datetime.date]]:
    """The member's base share terms as sorted ``(begins, ends)`` pairs for
    :func:`coverage_end`, an open end as ``datetime.date.max``; which bases
    count is as in :func:`base_coverage_end`."""
    bases = Subscription.objects.filter(
        member_id=member_id,
        share_type_variation__share_type__is_additional_share_type=False,
        admin_rejected_at__isnull=True,
    )
    if confirmed_only:
        bases = bases.filter(admin_confirmed=True)
    return sorted(
        (base.valid_from, effective_term_end(base) or datetime.date.max)
        for base in bases
    )


def coverage_end(
    terms: list[tuple[datetime.date, datetime.date]], start: datetime.date
) -> datetime.date | None:
    """Chain :func:`base_terms` from ``start``, as :func:`base_coverage_end`
    describes. A member has only a handful of bases, so this runs in Python."""
    one_day = datetime.timedelta(days=1)
    covered_until = start - one_day
    for begins, ends in terms:
        if begins > covered_until + one_day:
            break
        if ends == datetime.date.max:
            return ends
        covered_until = max(covered_until, ends)
    return covered_until if covered_until >= start else None


def assert_additional_share_has_base(
    *,
    member_id,
    share_type_variation_id,
    valid_from: datetime.date | None,
    valid_until: datetime.date | None,
) -> None:
    """Raise if this (would-be) subscription is an additional share without a
    base share covering its period.

    - No base running on ``valid_from`` → :class:`AdditionalShareRequiresBase`.
    - The bases cover the start but end before ``valid_until`` →
      :class:`AdditionalShareExceedsBase`, carrying the coverage's end as the
      suggested ``valid_until``.

    No-op for base (non-additional) shares, or when the variation / ``valid_from``
    can't be resolved (other validation rejects those first).
    """
    if not share_type_variation_id or valid_from is None:
        return
    variation = (
        ShareTypeVariation.objects.select_related("share_type")
        .filter(id=share_type_variation_id)
        .first()
    )
    if variation is None or not variation.share_type.is_additional_share_type:
        return

    covered_until = base_coverage_end(member_id, valid_from, confirmed_only=False)
    if covered_until is None:
        raise AdditionalShareRequiresBase(share_type_variation_id=variation.id)
    if valid_until is not None and covered_until < valid_until:
        raise AdditionalShareExceedsBase(suggested_valid_until=covered_until)


def assert_confirmed_base_covers(subscription: Subscription) -> None:
    """Refuse to confirm an additional share whose whole term confirmed base
    shares don't cover: a draft base may still be rejected or never confirmed,
    and only a confirmed one is packed. No-op for a base share."""
    if not subscription.share_type_variation.share_type.is_additional_share_type:
        return
    term_end = effective_term_end(subscription) or datetime.date.max
    covered_until = base_coverage_end(
        subscription.member_id, subscription.valid_from, confirmed_only=True
    )
    if covered_until is None or covered_until < term_end:
        raise AdditionalShareBaseNotConfirmed()


def subscriptions_holding(share_type_id: Any) -> QuerySet[Subscription]:
    """The subscriptions on a share type's sizes; while there are any, its
    ``is_additional_share_type`` stays put. Takes an id or an ``OuterRef``."""
    return Subscription.objects.filter(
        share_type_variation__share_type_id=share_type_id
    )


def refuse_additional_flag_flip(share_type: ShareType) -> None:
    """Refuse flipping ``is_additional_share_type`` once subscriptions hold
    the share type's sizes."""
    if share_type._state.adding:
        return
    stored_flag = (
        ShareType.objects.filter(pk=share_type.pk)
        .values_list("is_additional_share_type", flat=True)
        .first()
    )
    if stored_flag is None or stored_flag == share_type.is_additional_share_type:
        return
    if subscriptions_holding(share_type.pk).exists():
        raise ShareTypeAdditionalFlagLocked(field="is_additional_share_type")


def refuse_move_across_additional_flag(variation: ShareTypeVariation) -> None:
    """Refuse moving a subscribed size to a share type on the other side of
    the base / additional line."""
    if variation._state.adding:
        return
    stored_flag = (
        ShareTypeVariation.objects.filter(pk=variation.pk)
        .values_list("share_type__is_additional_share_type", flat=True)
        .first()
    )
    if stored_flag is None:
        return
    if stored_flag == variation.share_type.is_additional_share_type:
        return
    if Subscription.objects.filter(share_type_variation_id=variation.pk).exists():
        raise ShareTypeAdditionalFlagLocked(field="share_type")


def _as_id(value: Any) -> Any:
    """Normalise an FK input to its pk.

    The serializer sends ``member`` / ``share_type_variation`` as id strings,
    but the update path also accepts model instances (the setattr loop in
    ``update_draft_subscription`` assigns those straight to the FK). Both shapes
    have to compare like-for-like against the stored ``*_id``, and the pk is
    what may reach the rule's queryset: ``JasminModel.id`` is a ``CharField``, so
    filtering it by an instance stringifies the instance and silently matches
    nothing.
    """
    return getattr(value, "pk", value)


def assert_additional_share_has_base_on_update(
    subscription: Subscription,
    validated_data: dict[str, Any],
) -> None:
    """Apply the rule to a draft edit — but only when the edit MOVES one of the
    inputs the rule reads (member, variation, ``valid_from``, ``valid_until``).

    Clients PATCH whole rows back, so a field's presence in ``validated_data``
    carries no intent; only a value that differs from the stored one counts as a
    move. An edit that leaves all four where they are (a station change, a
    quantity fix) is therefore never held to account for the row's pre-existing
    state, which keeps an add-on whose base has gone missing repairable instead
    of delete-and-recreate. An edit that does move one of them is judged on the
    resulting values, so no write can introduce or re-assert a violation.
    """
    current: dict[str, Any] = {
        "member": subscription.member_id,
        "share_type_variation": subscription.share_type_variation_id,
        "valid_from": subscription.valid_from,
        "valid_until": subscription.valid_until,
    }
    resulting = {
        field: _as_id(validated_data[field]) if field in validated_data else stored
        for field, stored in current.items()
    }
    if resulting == current:
        return

    assert_additional_share_has_base(
        member_id=resulting["member"],
        share_type_variation_id=resulting["share_type_variation"],
        valid_from=resulting["valid_from"],
        valid_until=resulting["valid_until"],
    )
