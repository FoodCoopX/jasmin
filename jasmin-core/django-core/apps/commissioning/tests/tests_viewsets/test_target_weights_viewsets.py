"""The target weights of the share type sizes: the endpoint the size modal
edits them through, and the target weight the sizes, the shares and the share
weights CSV report for a date and a week.

The target of the test variation is 2.5 kg up to ISO week 15 of 2026 and 3 kg
from week 16 (Monday 13 April).
"""

from __future__ import annotations

import csv
import io
from datetime import date, datetime
from decimal import Decimal

import pytest
import time_machine
from django.urls import reverse
from rest_framework.test import APIClient

from apps.commissioning.models import ShareTypeVariationTargetWeight
from apps.commissioning.services.target_weights import target_weights_for
from apps.commissioning.tests.factories import (
    JasminUserFactory,
    ShareFactory,
    SharesDeliveryDayFactory,
    ShareTypeFactory,
    ShareTypeVariationFactory,
    ShareTypeVariationTargetWeightFactory,
)
from apps.commissioning.utils.csv_format import get_csv_dialect
from apps.commissioning.utils.iso_week_utils import week_day_to_date

URL = reverse("share_type_variation_target_weights-list")


@pytest.fixture(autouse=True)
def _frozen_clock():
    # A Monday away from any year boundary.
    with time_machine.travel(datetime(2026, 2, 2, 12, 0), tick=False):
        yield


def _variation_whose_target_rises_in_week_16():
    variation = ShareTypeVariationFactory()
    ShareTypeVariationTargetWeightFactory(
        share_type_variation=variation,
        valid_until=date(2026, 4, 12),
        target_weight=Decimal("2.500"),
    )
    ShareTypeVariationTargetWeightFactory(
        share_type_variation=variation,
        valid_from=date(2026, 4, 13),
        target_weight=Decimal("3.000"),
    )
    return variation


@pytest.mark.django_db
class TestShareTypeVariationTargetWeightViewSet:
    def test_the_office_sets_a_target_weight(self, api_client, tenant):
        variation = ShareTypeVariationFactory()

        response = api_client.post(
            URL,
            {
                "share_type_variation": variation.pk,
                "valid_from": "2026-01-05",
                "target_weight": "2.500",
            },
            format="json",
        )

        assert response.status_code == 201
        stored = ShareTypeVariationTargetWeight.objects.get(
            share_type_variation=variation
        )
        assert stored.target_weight == Decimal("2.500")
        assert stored.valid_until is None

    def test_a_later_target_weight_ends_the_open_one(self, api_client, tenant):
        first = ShareTypeVariationTargetWeightFactory()

        response = api_client.post(
            URL,
            {
                "share_type_variation": first.share_type_variation_id,
                "valid_from": "2026-04-13",
                "target_weight": "3.000",
            },
            format="json",
        )

        assert response.status_code == 201
        first.refresh_from_db()
        assert first.valid_until == date(2026, 4, 12)

    def test_a_target_weight_is_above_zero(self, api_client, tenant):
        variation = ShareTypeVariationFactory()

        response = api_client.post(
            URL,
            {
                "share_type_variation": variation.pk,
                "valid_from": "2026-01-05",
                "target_weight": "0",
            },
            format="json",
        )

        assert response.status_code == 400
        assert not ShareTypeVariationTargetWeight.objects.filter(
            share_type_variation=variation
        ).exists()

    def test_a_size_with_target_weights_is_deleted_with_them(self, api_client, tenant):
        target = ShareTypeVariationTargetWeightFactory()
        detail = reverse(
            "share_type_variation-detail", args=[target.share_type_variation_id]
        )

        assert api_client.get(detail).data["can_be_deleted"] is True
        response = api_client.delete(detail)

        assert response.status_code == 204
        assert not ShareTypeVariationTargetWeight.objects.filter(pk=target.pk).exists()

    def test_lists_a_sizes_target_weights_latest_first(self, api_client, tenant):
        variation = _variation_whose_target_rises_in_week_16()
        ShareTypeVariationTargetWeightFactory()

        response = api_client.get(URL, {"share_type_variation": variation.pk})

        assert response.status_code == 200
        assert [row["target_weight"] for row in response.data] == ["3.000", "2.500"]

    def test_lists_the_target_weights_of_a_share_option(self, api_client, tenant):
        harvest = ShareTypeVariationTargetWeightFactory(
            share_type_variation=ShareTypeVariationFactory(
                share_type=ShareTypeFactory(share_option="HARVEST_SHARE")
            )
        )
        ShareTypeVariationTargetWeightFactory(
            share_type_variation=ShareTypeVariationFactory(
                share_type=ShareTypeFactory(share_option="CHICKEN_SHARE")
            )
        )

        response = api_client.get(URL, {"share_option": "HARVEST_SHARE"})

        assert [row["id"] for row in response.data] == [harvest.pk]

    def test_staff_read_the_target_weights_but_do_not_set_them(self, tenant):
        client = APIClient()
        client.force_authenticate(user=JasminUserFactory(roles=["staff"]))
        variation = ShareTypeVariationFactory()

        assert client.get(URL).status_code == 200
        response = client.post(
            URL,
            {
                "share_type_variation": variation.pk,
                "valid_from": "2026-01-05",
                "target_weight": "2.500",
            },
            format="json",
        )
        assert response.status_code == 403


@pytest.mark.django_db
class TestTargetWeightInEffect:
    def test_the_size_list_reports_the_target_weight_of_its_date(
        self, api_client, tenant
    ):
        variation = _variation_whose_target_rises_in_week_16()

        def target_on(day: str) -> str | None:
            rows = api_client.get(
                reverse("share_type_variation-list"),
                {"share_type": variation.share_type_id, "active_at_date": day},
            ).data
            [row] = [row for row in rows if row["id"] == variation.pk]
            return row["active_target_weight"]

        assert target_on("2026-04-08") == "2.500"
        assert target_on("2026-04-15") == "3.000"

    def test_a_share_reports_the_target_weight_of_its_week(self, api_client, tenant):
        variation = _variation_whose_target_rises_in_week_16()
        day = SharesDeliveryDayFactory(day_number=2)
        for week in (15, 16):
            ShareFactory(
                year=2026,
                delivery_week=week,
                delivery_day=day,
                share_type_variation=variation,
            )

        response = api_client.get(
            reverse("share-list"),
            {"year": 2026, "share_type_variation": variation.pk},
        )

        assert sorted(
            (row["delivery_week"], row["share_type_variation_target_weight"])
            for row in response.data
        ) == [(15, "2.500"), (16, "3.000")]
        assert {row["share_type_variation_size_name"] for row in response.data} == {""}

    def test_the_csv_target_row_shows_the_target_of_the_ranges_last_week(
        self, api_client, tenant
    ):
        variation = _variation_whose_target_rises_in_week_16()
        day = SharesDeliveryDayFactory(day_number=2)
        for week in (15, 16):
            ShareFactory(
                year=2026,
                delivery_week=week,
                delivery_day=day,
                share_type_variation=variation,
            )
        dialect = get_csv_dialect()
        label = f"{variation.share_type.name} {variation.size}"

        def target_up_to(date_to: str) -> str:
            response = api_client.get(
                reverse("share-export-csv"),
                {"date_from": "2026-04-06", "date_to": date_to},
            )
            body = b"".join(response.streaming_content).decode("utf-8-sig")
            header, target_row, *_ = csv.reader(
                io.StringIO(body), delimiter=dialect.delimiter
            )
            assert target_row[0] == "Soll"
            return target_row[header.index(label)]

        assert target_up_to("2026-04-12") == dialect.format(Decimal("2.500"))
        assert target_up_to("2026-04-19") == dialect.format(Decimal("3.000"))

    def test_the_csv_and_the_share_list_show_a_sizes_name(self, api_client, tenant):
        variation = ShareTypeVariationFactory(size_name="Familienkiste")
        ShareFactory(
            year=2026,
            delivery_week=15,
            delivery_day=SharesDeliveryDayFactory(day_number=2),
            share_type_variation=variation,
        )

        [share_row] = api_client.get(
            reverse("share-list"),
            {"year": 2026, "share_type_variation": variation.pk},
        ).data
        response = api_client.get(
            reverse("share-export-csv"),
            {"date_from": "2026-04-06", "date_to": "2026-04-12"},
        )
        body = b"".join(response.streaming_content).decode("utf-8-sig")
        header = next(
            csv.reader(io.StringIO(body), delimiter=get_csv_dialect().delimiter)
        )

        assert share_row["share_type_variation_size"] == variation.size
        assert share_row["share_type_variation_size_name"] == "Familienkiste"
        assert f"{variation.share_type.name} Familienkiste" in header

    @pytest.mark.parametrize(
        ("size", "label"), [("HALF", "HALB"), ("ONE_SIZE", "X"), ("XL", "XL")]
    )
    def test_the_csv_shows_an_unnamed_size_as_the_app_does(
        self, api_client, tenant, size, label
    ):
        variation = ShareTypeVariationFactory(size=size)
        ShareFactory(
            year=2026,
            delivery_week=15,
            delivery_day=SharesDeliveryDayFactory(day_number=2),
            share_type_variation=variation,
        )

        response = api_client.get(
            reverse("share-export-csv"),
            {"date_from": "2026-04-06", "date_to": "2026-04-12"},
        )
        body = b"".join(response.streaming_content).decode("utf-8-sig")
        header = next(
            csv.reader(io.StringIO(body), delimiter=get_csv_dialect().delimiter)
        )

        assert header == ["KW", f"{variation.share_type.name} {label}"]

    def test_the_csv_keeps_two_sizes_of_one_name_apart(self, api_client, tenant):
        small = ShareTypeVariationFactory(size="S", size_name="Kiste")
        medium = ShareTypeVariationFactory(
            share_type=small.share_type, size="M", size_name="Kiste"
        )
        day = SharesDeliveryDayFactory(day_number=2)
        for variation, weight in ((small, "1.000"), (medium, "3.000")):
            ShareFactory(
                delivery_day=day,
                share_type_variation=variation,
                weight1=Decimal(weight),
            )
        dialect = get_csv_dialect()

        response = api_client.get(
            reverse("share-export-csv"),
            {"date_from": "2026-04-06", "date_to": "2026-04-12"},
        )
        body = b"".join(response.streaming_content).decode("utf-8-sig")
        header, _target_row, week_row = csv.reader(
            io.StringIO(body), delimiter=dialect.delimiter
        )

        label = f"{small.share_type.name} Kiste"
        assert header == ["KW", label, label]
        # The columns run by size: M before S.
        assert week_row[1:] == [
            dialect.format(Decimal("3.000")),
            dialect.format(Decimal("1.000")),
        ]

    def test_the_csv_shows_one_column_per_size_under_its_latest_name(
        self, api_client, tenant
    ):
        predecessor = ShareTypeVariationFactory(valid_until=date(2026, 4, 12))
        successor = ShareTypeVariationFactory(
            share_type=predecessor.share_type,
            size=predecessor.size,
            valid_from=date(2026, 4, 13),
            size_name="Familienkiste",
        )
        day = SharesDeliveryDayFactory(day_number=2)
        for week, variation in ((15, predecessor), (16, successor)):
            ShareFactory(
                delivery_week=week,
                delivery_day=day,
                share_type_variation=variation,
                weight1=Decimal("2.000"),
            )
        dialect = get_csv_dialect()

        response = api_client.get(
            reverse("share-export-csv"),
            {"date_from": "2026-04-06", "date_to": "2026-04-19"},
        )
        body = b"".join(response.streaming_content).decode("utf-8-sig")
        header, _target_row, *week_rows = csv.reader(
            io.StringIO(body), delimiter=dialect.delimiter
        )

        assert header == ["KW", f"{predecessor.share_type.name} Familienkiste"]
        assert [row[1] for row in week_rows] == [dialect.format(Decimal("2.000"))] * 2

    def test_a_share_takes_the_target_of_its_iso_week_across_the_year_end(
        self, api_client, tenant
    ):
        """ISO week 1 of 2027 starts on Monday 4 January; 1 January 2027 still
        lies in week 53 of 2026."""
        variation = ShareTypeVariationFactory()
        ShareTypeVariationTargetWeightFactory(
            share_type_variation=variation,
            valid_from=date(2026, 12, 28),
            valid_until=date(2027, 1, 3),
            target_weight=Decimal("3.000"),
        )
        ShareTypeVariationTargetWeightFactory(
            share_type_variation=variation,
            valid_from=date(2027, 1, 4),
            target_weight=Decimal("3.500"),
        )
        day = SharesDeliveryDayFactory(day_number=2)
        weeks = [(2026, 53), (2027, 1)]
        for year, week in weeks:
            ShareFactory(
                year=year,
                delivery_week=week,
                delivery_day=day,
                share_type_variation=variation,
            )

        response = api_client.get(
            reverse("share-list"), {"share_type_variation": variation.pk}
        )

        assert sorted(
            (
                row["year"],
                row["delivery_week"],
                row["share_type_variation_target_weight"],
            )
            for row in response.data
        ) == [(2026, 53, "3.000"), (2027, 1, "3.500")]
        target_weights = target_weights_for([variation.pk])
        assert [
            target_weights.on(variation.pk, week_day_to_date(year, week, 0))
            for year, week in weeks
        ] == [Decimal("3.000"), Decimal("3.500")]
