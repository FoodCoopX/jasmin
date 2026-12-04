"""The target weight of a share type size on a date.

A size's target weight changes over time like its price:
``ShareTypeVariationTargetWeight`` rows hold it for whole ISO weeks. A size
without a row for a date has no target then.
"""

from __future__ import annotations

import datetime
from collections import defaultdict
from collections.abc import Iterable
from decimal import Decimal

from django.db.models import CharField, DateField, Func, OuterRef, Subquery, Value
from django.db.models.functions import Cast, Concat

from ..models import ShareTypeVariationTargetWeight
from ..models.managers import active_on_date_q
from ..utils.iso_week_utils import week_day_to_date


class TargetWeights:
    """The target weight windows of some sizes, loaded in one query by
    :func:`target_weights_for`."""

    def __init__(
        self, windows_by_variation: dict[str, list[ShareTypeVariationTargetWeight]]
    ) -> None:
        self._windows_by_variation = windows_by_variation

    def on(self, variation_id: str, on_date: datetime.date) -> Decimal | None:
        """The target weight of ``variation_id`` on ``on_date``."""
        for window in self._windows_by_variation.get(str(variation_id), ()):
            if window.is_active_at(on_date):
                return window.target_weight
        return None

    def in_week(
        self, variation_ids: Iterable[str], year: int, week: int
    ) -> dict[str, Decimal | None]:
        """Each of ``variation_ids``' target weight in an ISO week."""
        monday = week_day_to_date(year, week, 0)
        return {str(each): self.on(each, monday) for each in variation_ids}

    def held_since(
        self, variation_id: str, on_date: datetime.date
    ) -> tuple[Decimal, datetime.date] | None:
        """The target weight of ``variation_id`` on ``on_date`` and the day it
        has held since. A window directly before with the same weight counts as
        the same weight, so saving it again as a new window keeps its start."""
        windows = sorted(
            self._windows_by_variation.get(str(variation_id), ()),
            key=lambda window: window.valid_from,
            reverse=True,
        )
        current = next((each for each in windows if each.is_active_at(on_date)), None)
        if current is None:
            return None
        since = current.valid_from
        for window in windows:
            if window.valid_from >= since:
                continue
            if (
                window.valid_until != since - datetime.timedelta(days=1)
                or window.target_weight != current.target_weight
            ):
                break
            since = window.valid_from
        return current.target_weight, since


def target_weights_for(variation_ids: Iterable[str]) -> TargetWeights:
    windows: dict[str, list[ShareTypeVariationTargetWeight]] = defaultdict(list)
    for window in (
        ShareTypeVariationTargetWeight.objects.filter(
            share_type_variation_id__in={str(each) for each in variation_ids}
        )
        .only("share_type_variation", "valid_from", "valid_until", "target_weight")
        .order_by()
    ):
        windows[str(window.share_type_variation_id)].append(window)
    return TargetWeights(windows)


def target_weights_in_week(
    variation_ids: Iterable[str], year: int, week: int
) -> dict[str, Decimal | None]:
    """Each size's target weight in an ISO week, keyed by its id."""
    variation_ids = {str(each) for each in variation_ids}
    return target_weights_for(variation_ids).in_week(variation_ids, year, week)


def active_target_weight(on_date: datetime.date, variation_ref: str = "pk") -> Subquery:
    """For annotating a queryset: the target weight on ``on_date`` of the
    size ``variation_ref`` names."""
    return Subquery(
        ShareTypeVariationTargetWeight.current.active_at_date(on_date)
        .filter(share_type_variation=OuterRef(variation_ref))
        .order_by("-valid_from")
        .values("target_weight")[:1]
    )


def _iso_week_monday(year: OuterRef, week: OuterRef) -> Func:
    """The Monday of an ISO week, in SQL; Postgres reads ``2026-5`` with
    ``IYYY-IW`` as the Monday of ISO week 5 of 2026."""
    return Func(
        Concat(
            Cast(year, output_field=CharField()),
            Value("-"),
            Cast(week, output_field=CharField()),
        ),
        Value("IYYY-IW"),
        function="to_date",
        output_field=DateField(),
    )


def target_weight_in_row_week(
    variation_ref: str, year_field: str, week_field: str
) -> Subquery:
    """For annotating a queryset: the target weight of the size
    ``variation_ref`` names in the ISO week of the row's year and week."""
    monday = _iso_week_monday(OuterRef(year_field), OuterRef(week_field))
    return Subquery(
        ShareTypeVariationTargetWeight.objects.filter(
            active_on_date_q(monday), share_type_variation=OuterRef(variation_ref)
        )
        .order_by("-valid_from")
        .values("target_weight")[:1]
    )
