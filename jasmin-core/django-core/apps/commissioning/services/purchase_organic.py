"""The organic status of a purchase.

A purchase carries its share article's organic status. ``organic`` and
``in_conversion`` can only be carried through from a seller holding an
organic certificate valid on the Monday of the purchase's delivery week; a
purchase without one is still saved, and is flagged so the office sees the
missing certificate.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import Any

from isoweek import Week

from ..models import OrganicCertificate, Purchase, ShareArticle
from ..models.managers import active_on_date_q

CERTIFIED_STATUSES = (
    ShareArticle.OrganicStatus.ORGANIC,
    ShareArticle.OrganicStatus.IN_CONVERSION,
)


def add_organic_status(
    model: str, rows: list[dict[str, Any]], groups: Iterable[Mapping[str, Any]]
) -> None:
    """Fill in each purchase summary row's ``organic_status`` and
    ``organic_certificate_missing`` from the purchases in the summary's
    ``groups``; the summary of another ``model`` is left as it is."""
    if model != "purchase":
        return
    purchases = [entry for group in groups for entry in group["actual_entries"]]
    missing = purchases_missing_a_certificate(purchases)
    by_id = {purchase.pk: purchase for purchase in purchases}
    for row in rows:
        purchase = by_id[row["id"]]
        row["organic_status"] = purchase.share_article.organic_status
        row["organic_certificate_missing"] = purchase.pk in missing


def purchases_missing_a_certificate(purchases: Iterable[Purchase]) -> set[str]:
    """The ids of the purchases of an organic or in-conversion article whose
    seller holds no organic certificate valid in their delivery week, a
    purchase without a seller included. One query per delivery week."""
    claiming = [
        purchase
        for purchase in purchases
        if purchase.share_article.organic_status in CERTIFIED_STATUSES
    ]
    sellers_by_week: dict[tuple[int, int], set[str]] = {}
    for purchase in claiming:
        if purchase.seller_id:
            year_week = (purchase.year, purchase.delivery_week)
            sellers_by_week.setdefault(year_week, set()).add(purchase.seller_id)

    certified: set[tuple[int, int, str]] = set()
    for (year, week), seller_ids in sellers_by_week.items():
        monday = Week(year, week).monday()
        certified.update(
            (year, week, reseller_id)
            for reseller_id in OrganicCertificate.objects.filter(
                active_on_date_q(monday), reseller_id__in=seller_ids
            ).values_list("reseller_id", flat=True)
        )
    return {
        purchase.pk
        for purchase in claiming
        if (purchase.year, purchase.delivery_week, purchase.seller_id) not in certified
    }
