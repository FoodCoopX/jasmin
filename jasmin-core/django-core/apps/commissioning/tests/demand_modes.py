"""The three sources a week's share demand comes from, for tests that read the
stock it books: subscriptions, the office's own imports, and the imports of a
host application."""

from __future__ import annotations

import datetime
import uuid

from django.db.models import Sum
from django.utils import timezone

from apps.commissioning.models import (
    ExternalShareDemand,
    MovementShareArticle,
    Share,
    ShareImportBatch,
)
from apps.commissioning.tests.factories import (
    ShareDeliveryFactory,
    SubscriptionFactory,
)
from apps.shared.tenants.models import TenantSettings

IMPORT_MODES = ("uploaded", "host")
DEMAND_MODES = ("subscriptions", *IMPORT_MODES)


def use_demand_mode(mode, tenant, settings) -> None:
    if mode == "host":
        settings.JASMIN_HOST = "tapir"
        return
    TenantSettings.objects.update_or_create(
        tenant=tenant,
        valid_until=None,
        defaults={
            "valid_from": timezone.now() - datetime.timedelta(days=1),
            "uploads_weekly_share_amount": mode == "uploaded",
        },
    )


def import_batch(week) -> ShareImportBatch:
    return ShareImportBatch.objects.create(
        year=2026,
        delivery_week=week,
        file_checksum=uuid.uuid4().hex,
        original_filename="demand.csv",
        status=ShareImportBatch.STATUS_VALIDATED,
    )


def add_demand(mode, station_day, variation, week, quantity) -> None:
    """Demand for ``quantity`` shares of ``variation`` at ``station_day``."""
    share, _ = Share.get_or_create_for_delivery(
        year=2026,
        delivery_week=week,
        delivery_day=station_day.delivery_day,
        share_type_variation=variation,
    )
    if mode in IMPORT_MODES:
        ExternalShareDemand.objects.create(
            batch=import_batch(week),
            year=2026,
            delivery_week=week,
            delivery_station_day=station_day,
            share_type_variation=variation,
            quantity=quantity,
        )
        return
    subscription = SubscriptionFactory(
        share_type_variation=variation,
        default_delivery_station_day=station_day,
        quantity=quantity,
    )
    ShareDeliveryFactory(
        share=share, delivery_station_day=station_day, subscription=subscription
    )


def booked(**contents):
    """The amount the shares take from stock, over the share contents
    ``contents`` selects."""
    total = MovementShareArticle.objects.filter(
        movement_type="SHARECONTENT",
        is_theoretical=False,
        **{f"share_content__{lookup}": value for lookup, value in contents.items()},
    ).aggregate(total=Sum("amount"))["total"]
    return -(total or 0)
