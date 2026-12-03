"""A seeded week's plan: a forecast for every harvested article, with its plot
and bed where it grows in the field, and the share contents the planning page
would save, from which the harvest, washing, cleaning, purchase and packing
lists are built."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from typing import Any

from isoweek import Week

from apps.commissioning.models import (
    DeliveryStationDay,
    Forecast,
    ShareArticle,
    ShareContent,
    ShareTypeVariation,
)
from apps.commissioning.models.choices import ShareOptions, VegetableSizeOptions
from apps.commissioning.services.forecast_service import ForecastService
from apps.commissioning.services.share_content_service import ShareContentService
from apps.commissioning.utils.iso_week_utils import saturday_of_iso_week

from .catalogue import PRODUCE, Produce
from .orders import order_sizes
from .structure import SIZE_ORDER, FarmSetup, last_delivery_day

# A forecast holds this many harvest PUs of its article.
FORECAST_PUS = 6


@dataclass
class PlanCounts:
    forecasts: int = 0
    planned_articles: int = 0


def plan_week(setup: FarmSetup, week: Week) -> PlanCounts:
    """The forecasts and the share contents of ``week`` the tenant has none of
    yet; an article already planned in the week is left as it is."""
    counts = PlanCounts()
    counts.forecasts = _forecast(setup, week)
    station_days = _station_days_of_week(setup, week)
    if not station_days:
        return counts
    variations = _variations_by_option(setup, week)
    planned = set(
        ShareContent.objects.filter(
            share__year=week.year,
            share__delivery_week=week.week,
            share_article_id__in=[article.pk for article in setup.articles.values()],
        ).values_list("share_article_id", "unit", "size")
    )
    service = ShareContentService()
    for produce in PRODUCE:
        article = setup.articles[produce.name]
        if not produce.in_shares or (
            (article.pk, produce.unit, VegetableSizeOptions.M) in planned
        ):
            continue
        payload = _planning_payload(produce, article, week, station_days, variations)
        if payload is not None and service.process_share_planning_data(payload):
            counts.planned_articles += 1
    return counts


def _forecast(setup: FarmSetup, week: Week) -> int:
    """A forecast for every harvested article and size the week's shares and
    orders need; without one an amount isn't harvested but bought in."""
    existing = set(
        Forecast.objects.filter(year=week.year, delivery_week=week.week).values_list(
            "share_article_id", "unit", "size"
        )
    )
    service = ForecastService()
    created = 0
    for produce in PRODUCE:
        if produce.is_purchased:
            continue
        article = setup.articles[produce.name]
        for size in order_sizes(produce):
            if (article.pk, produce.unit, size) in existing:
                continue
            plot = (
                setup.plots[produce.plot % len(setup.plots)]
                if produce.plot is not None
                else None
            )
            service.create_forecast_with_related_objects(
                {
                    "year": week.year,
                    "delivery_week": week.week,
                    "share_article": article,
                    "unit": produce.unit,
                    "size": size,
                    "amount": produce.per_pu * FORECAST_PUS,
                    "plot": plot,
                    "bed_number": produce.bed if plot is not None else None,
                    "note": produce.harvest_note,
                    "for_all_harvest_shares": False,
                    "for_all_harvest_shares_fruit": False,
                    "for_all_resellers": True,
                }
            )
            created += 1
    return created


def _station_days_of_week(setup: FarmSetup, week: Week) -> list[DeliveryStationDay]:
    saturday = saturday_of_iso_week(week.year, week.week)
    return [
        station_day
        for station_day in setup.station_days
        if station_day.is_active_at(saturday)
        and station_day.delivery_day.is_active_at(saturday)
    ]


def _variations_by_option(
    setup: FarmSetup, week: Week
) -> dict[str, list[ShareTypeVariation]]:
    """The physical sizes of the week, smallest first, by share option."""
    share_types = {
        ShareOptions.HARVEST_SHARE: setup.harvest_type,
        ShareOptions.HARVEST_SHARE_FRUITS_ONLY: setup.fruit_type,
        ShareOptions.HONEY_SHARE: setup.honey_type,
    }
    variations = sorted(
        ShareTypeVariation.current.active_at_date(
            saturday_of_iso_week(week.year, week.week)
        ).filter(
            share_type__in=share_types.values(),
            variation_type=ShareTypeVariation.VariationType.PHYSICAL,
        ),
        key=lambda variation: SIZE_ORDER.index(variation.size),
    )
    return {
        option: [
            variation
            for variation in variations
            if variation.share_type_id == share_type.pk
        ]
        for option, share_type in share_types.items()
    }


def _planning_payload(
    produce: Produce,
    article: ShareArticle,
    week: Week,
    station_days: list[DeliveryStationDay],
    variations: dict[str, list[ShareTypeVariation]],
) -> dict[str, Any] | None:
    """What the planning page sends for ``produce``: an amount per delivery day
    and size, on every day or on the week's last one only."""
    last_day = last_delivery_day(station_days)
    days = {
        station_day.delivery_day
        for station_day in station_days
        if produce.every_day or station_day.delivery_day_id == last_day.pk
    }
    amounts = _amount_per_variation(produce, variations[produce.share_option])
    if not amounts:
        return None
    payload: dict[str, Any] = {
        "year": week.year,
        "delivery_week": week.week,
        "share_article": article.pk,
        "unit": produce.unit,
        "size": VegetableSizeOptions.M,
        "note": produce.packing_note,
        "seller": None,
        "washing": produce.washing,
        "cleaning": produce.cleaning,
    }
    if produce.is_purchased:
        payload["seller"] = article.seller_1_id
    for day in days:
        for variation, amount in amounts:
            payload[f"day_{day.pk}_variation_{variation.pk}"] = amount
    return payload


def _amount_per_variation(
    produce: Produce, variations: list[ShareTypeVariation]
) -> list[tuple[ShareTypeVariation, Decimal]]:
    """The amount per share of each size: the add-on amount for a fruit or
    honey share, else the small amount for the smallest size and the large one
    for the others."""
    pairs = []
    for index, variation in enumerate(variations):
        if produce.share_option != ShareOptions.HARVEST_SHARE:
            amount = produce.add_on
        else:
            amount = produce.small if index == 0 else produce.large
        if amount is not None:
            pairs.append((variation, amount))
    return pairs
