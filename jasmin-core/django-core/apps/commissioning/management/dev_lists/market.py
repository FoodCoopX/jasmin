"""The market price list of the seeded weeks: a price for every active PLU,
carried over from its last one with some of them changed, so the price list
marks changes."""

from __future__ import annotations

from collections.abc import Iterable
from decimal import Decimal

from isoweek import Week

from apps.commissioning.models import (
    MarketArticle,
    MarketPrice,
    MarketProductGroup,
    ScaleTaxCode,
)
from apps.commissioning.models.choices import UnitOptions
from apps.shared.iso_week_filters import iso_week_bound

from .catalogue import PRODUCE
from .structure import TAX_RATE_FOOD, FarmSetup

# The gross price of a PLU that has never had one.
FIRST_PRICES: dict[str, Decimal] = {
    UnitOptions.KG: Decimal("3.90"),
    UnitOptions.PCS: Decimal("2.50"),
    UnitOptions.BUNCH: Decimal("1.90"),
}
FIRST_PRICE_OTHER_UNIT = Decimal("2.90")
OWN_FARM_ORIGIN = "eigener Hof"
# Every so many PLUs cost this much more than in their last week.
PRICE_CHANGE = Decimal("0.20")
CHANGE_EVERY_PLUS = 7
FIRST_SEEDED_PLU = 9001


def seed_market_prices(setup: FarmSetup, weeks: Iterable[Week]) -> int:
    """A price in each of ``weeks`` for every active PLU without one; returns
    how many were created."""
    _ensure_market_articles(setup)
    plus = list(MarketArticle.objects.filter(is_active=True).order_by("plu_number"))
    created = 0
    for week in weeks:
        priced = set(
            MarketPrice.objects.filter(
                year=week.year, delivery_week=week.week
            ).values_list("market_article_id", flat=True)
        )
        missing = [plu for plu in plus if plu.pk not in priced]
        if not missing:
            continue
        latest: dict[str, MarketPrice] = {}
        for price in MarketPrice.objects.filter(
            iso_week_bound((week.year, week.week), "lt"), market_article__in=missing
        ).order_by("year", "delivery_week"):
            latest[price.market_article_id] = price
        prices = [
            _price(plu, latest.get(plu.pk), week, change=index % CHANGE_EVERY_PLUS == 0)
            for index, plu in enumerate(missing)
        ]
        created += len(MarketPrice.objects.bulk_create(prices))
    return created


def _price(
    plu: MarketArticle, previous: MarketPrice | None, week: Week, *, change: bool
) -> MarketPrice:
    if previous is None:
        gross_price = FIRST_PRICES.get(plu.unit, FIRST_PRICE_OTHER_UNIT)
    else:
        gross_price = previous.gross_price
    if change:
        gross_price += PRICE_CHANGE
    return MarketPrice(
        year=week.year,
        delivery_week=week.week,
        market_article=plu,
        gross_price=gross_price,
        origin=previous.origin if previous else OWN_FARM_ORIGIN,
        is_active=previous.is_active if previous else True,
    )


def _ensure_market_articles(setup: FarmSetup) -> None:
    """PLUs for the harvested produce where the tenant has none at all."""
    if MarketArticle.objects.exists():
        return
    group, _ = MarketProductGroup.objects.get_or_create(
        number=1, defaults={"name": "Gemüse"}
    )
    tax_code, _ = ScaleTaxCode.objects.get_or_create(
        tax_rate=TAX_RATE_FOOD, defaults={"code": 1}
    )
    MarketArticle.objects.bulk_create(
        MarketArticle(
            plu_number=FIRST_SEEDED_PLU + index,
            share_article=setup.articles[produce.name],
            product_group=group,
            scale_tax_code=tax_code,
            unit=produce.unit,
            name=produce.name,
        )
        for index, produce in enumerate(PRODUCE)
        if not produce.is_purchased
    )
