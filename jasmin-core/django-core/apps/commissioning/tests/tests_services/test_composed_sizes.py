"""A size is composed of others or part of one, never both, over every row of
its share type and size; and the sizes list says which of the two each row is.

The clock stands on Monday 6 April 2026, the day a new season's rows start;
the factories' rows start on 5 January.
"""

from __future__ import annotations

import datetime
from decimal import Decimal

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework import status

from apps.commissioning.models import ShareTypeVariation, VirtualVariationComponent
from apps.commissioning.tests.factories import (
    ShareTypeFactory,
    ShareTypeVariationFactory,
    VirtualVariationComponentFactory,
)

NAME = "Familienkiste"
NEW_SEASON = datetime.date(2026, 4, 6)
OLD_SEASON_END = datetime.date(2026, 4, 5)
LIST_URL = reverse("share_type_variation-list")
COMPONENTS_URL = reverse("virtual_variation_components-list")
PART_OF_COMPOSED = "share_type_variation.part_of_composed_size"

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _in_factory_week(clock_in_factory_week):
    yield


@pytest.fixture
def share_type(tenant):
    return ShareTypeFactory(share_option="HARVEST_SHARE")


def _size(share_type, size, **fields):
    return ShareTypeVariationFactory(share_type=share_type, size=size, **fields)


def _composed(share_type, size, *parts, **fields):
    """A composed row of ``size`` packed as one of each of ``parts``."""
    composed = _size(share_type, size, variation_type="virtual", **fields)
    for part in parts:
        VirtualVariationComponentFactory(
            virtual_variation=composed, physical_variation=part
        )
    return composed


def _compose(api_client, variation, *parts):
    return api_client.post(
        COMPONENTS_URL,
        {
            "virtual_variation": variation.pk,
            "components": [{"physical_variation": part.pk} for part in parts],
        },
        format="json",
    )


def _patch(api_client, variation, **fields):
    return api_client.patch(
        reverse("share_type_variation-detail", args=[variation.pk]),
        fields,
        format="json",
    )


def _assert_refused(resp, code, **details):
    assert resp.status_code == status.HTTP_409_CONFLICT, resp.data
    assert resp.data["code"] == code
    assert resp.data["details"] == details


class TestAPartIsNotComposedItself:
    @pytest.mark.parametrize("size_name, label", [("", "L"), (NAME, NAME)])
    def test_the_components_endpoint_refuses_naming_the_composed_size(
        self, api_client, share_type, size_name, label
    ):
        small, medium = _size(share_type, "S"), _size(share_type, "M")
        _composed(share_type, "L", medium, size_name=size_name)

        resp = _compose(api_client, medium, small)

        _assert_refused(resp, PART_OF_COMPOSED, composed_sizes=label)
        medium.refresh_from_db()
        assert medium.variation_type == "physical"

    def test_the_sizes_endpoint_refuses(self, api_client, share_type):
        medium = _size(share_type, "M")
        _composed(share_type, "L", medium)

        resp = _patch(api_client, medium, variation_type="virtual")

        _assert_refused(resp, PART_OF_COMPOSED, composed_sizes="L")

    def test_a_new_seasons_row_is_refused_too(self, api_client, share_type):
        medium = _size(share_type, "M")
        _composed(share_type, "L", medium)

        resp = api_client.post(
            LIST_URL,
            {
                "share_type": share_type.pk,
                "size": "M",
                "valid_from": NEW_SEASON.isoformat(),
                "variation_type": "virtual",
            },
            format="json",
        )

        _assert_refused(resp, PART_OF_COMPOSED, composed_sizes="L")
        medium.refresh_from_db()
        assert medium.valid_until is None

    def test_a_composed_size_that_ended_before_the_row_does_not_count(
        self, api_client, share_type
    ):
        small, medium = _size(share_type, "S"), _size(share_type, "M")
        _composed(share_type, "L", medium, valid_until=OLD_SEASON_END)
        successor = _size(share_type, "M", valid_from=NEW_SEASON)

        assert _compose(api_client, successor, small).status_code == 201

    def test_a_composed_size_that_ended_while_the_row_ran_counts(
        self, api_client, share_type
    ):
        small, medium = _size(share_type, "S"), _size(share_type, "M")
        _composed(share_type, "L", medium, valid_until=OLD_SEASON_END)

        resp = _compose(api_client, medium, small)

        _assert_refused(resp, PART_OF_COMPOSED, composed_sizes="L")

    def test_a_size_in_no_composed_one_can_be_composed(self, api_client, share_type):
        small, medium = _size(share_type, "S"), _size(share_type, "M")
        _composed(share_type, "L", small)

        assert _compose(api_client, medium, small).status_code == 201


class TestAComposedSizeIsNoPart:
    """The same state reached from the composed size that would hold it."""

    @pytest.fixture
    def medium(self, share_type):
        """The size M, composed from the new season on."""
        medium = _size(share_type, "M", size_name=NAME)
        _composed(share_type, "M", _size(share_type, "S"), valid_from=NEW_SEASON)
        medium.refresh_from_db()
        return medium

    def test_a_component_whose_next_row_is_composed_is_refused(
        self, api_client, share_type, medium
    ):
        large = _size(share_type, "L")

        resp = _compose(api_client, large, medium)

        _assert_refused(resp, "virtual_component.composed", component=NAME)
        large.refresh_from_db()
        assert large.variation_type == "physical"

    def test_a_composed_size_ending_before_that_row_may_hold_it(
        self, api_client, share_type, medium
    ):
        large = _size(share_type, "L", valid_until=OLD_SEASON_END)

        assert _compose(api_client, large, medium).status_code == 201

    def test_a_composed_size_cannot_be_extended_into_that_rows_weeks(
        self, api_client, share_type, medium
    ):
        large = _composed(share_type, "L", medium, valid_until=OLD_SEASON_END)

        resp = _patch(api_client, large, valid_until=None)

        _assert_refused(resp, "virtual_component.composed", component=NAME)

    def test_a_component_cannot_move_to_a_size_with_a_composed_row(
        self, api_client, share_type, medium
    ):
        part = _size(share_type, "XS", valid_until=OLD_SEASON_END)
        ShareTypeVariation.objects.filter(pk=medium.pk).delete()
        _composed(share_type, "L", part)

        resp = _patch(api_client, part, size="M")

        _assert_refused(resp, "virtual_component.composed", component="M")

    def test_a_size_is_no_part_of_its_own_row(self, api_client, share_type):
        medium = _size(share_type, "M")
        successor = _size(share_type, "M", valid_from=NEW_SEASON)

        resp = _compose(api_client, successor, medium)

        _assert_refused(resp, "virtual_component.composed", component="M")

    def test_stored_rows_that_break_the_rule_can_still_be_edited_and_ended(
        self, api_client, share_type
    ):
        small, medium = _size(share_type, "S"), _size(share_type, "M")
        large = _composed(share_type, "L", medium)
        ShareTypeVariation.objects.filter(pk=medium.pk).update(variation_type="virtual")
        VirtualVariationComponent.objects.bulk_create(
            [
                VirtualVariationComponent(
                    virtual_variation=medium, physical_variation=small
                )
            ]
        )

        for row in (medium, large):
            assert _patch(api_client, row, sort_order=4).status_code == 200
            ended = _patch(api_client, row, valid_until="2026-12-27")
            assert ended.status_code == 200, ended.data


class TestTheSizesList:
    def _rows(self, client, **params):
        resp = client.get(LIST_URL, params)
        assert resp.status_code == status.HTTP_200_OK, resp.data
        return {row["id"]: row for row in resp.json()}

    def test_says_which_sizes_are_parts_and_what_a_composed_one_consists_of(
        self, api_client, share_type
    ):
        medium = _size(share_type, "M", size_name=NAME)
        small, extra = _size(share_type, "S"), _size(share_type, "XS")
        large = _composed(share_type, "L", medium, small)
        VirtualVariationComponent.objects.filter(physical_variation=small).update(
            quantity=Decimal("2")
        )

        rows = self._rows(api_client)

        assert {pk: row["is_component"] for pk, row in rows.items()} == {
            medium.pk: True,
            small.pk: True,
            extra.pk: False,
            large.pk: False,
        }
        assert rows[large.pk]["components"] == [
            {"size": "S", "size_name": "", "quantity": 2.0},
            {"size": "M", "size_name": NAME, "quantity": 1.0},
        ]
        assert rows[medium.pk]["components"] == []

    def test_names_a_component_as_the_row_running_then(self, api_client, share_type):
        old_row = _size(share_type, "M", size_name="Alte Kiste")
        ended = _composed(share_type, "L", old_row, valid_until=OLD_SEASON_END)
        running = _composed(share_type, "XL", old_row)
        successor = _size(share_type, "M", size_name=NAME, valid_from=NEW_SEASON)

        rows = self._rows(api_client)

        [shown_before] = rows[ended.pk]["components"]
        [shown_now] = rows[running.pk]["components"]
        assert shown_before["size_name"] == "Alte Kiste"
        assert shown_now["size_name"] == NAME
        assert rows[successor.pk]["is_component"] is True

    def test_a_row_starting_after_the_composed_size_ended_is_no_part(
        self, api_client, share_type
    ):
        old_row = _size(share_type, "M")
        _composed(share_type, "L", old_row, valid_until=OLD_SEASON_END)
        successor = _size(share_type, "M", valid_from=NEW_SEASON)

        rows = self._rows(api_client)

        assert rows[old_row.pk]["is_component"] is True
        assert rows[successor.pk]["is_component"] is False

    def test_create_and_update_answer_with_both(self, api_client, share_type):
        medium = _size(share_type, "M")
        large = _composed(share_type, "L", medium)

        created = api_client.post(
            LIST_URL,
            {
                "share_type": share_type.pk,
                "size": "M",
                "valid_from": NEW_SEASON.isoformat(),
            },
            format="json",
        )
        updated = _patch(api_client, large, sort_order=3)

        assert created.status_code == status.HTTP_201_CREATED, created.data
        assert created.data["is_component"] is True
        assert created.data["components"] == []
        assert updated.status_code == status.HTTP_200_OK, updated.data
        assert updated.data["is_component"] is False
        assert updated.data["components"] == [
            {"size": "M", "size_name": "", "quantity": 1.0}
        ]

    def test_leaves_both_out_for_anonymous_visitors(self, anon_client, share_type):
        large = _composed(share_type, "L", _size(share_type, "M"))

        row = self._rows(anon_client)[large.pk]

        assert "is_component" not in row
        assert "components" not in row

    def test_more_composed_sizes_cost_no_more_queries(self, api_client, share_type):
        small, medium = _size(share_type, "S"), _size(share_type, "M")

        def queries():
            with CaptureQueriesContext(connection) as captured:
                self._rows(api_client)
            return len(captured)

        _composed(share_type, "L", small, medium)
        with_one = queries()
        for size in ("XL", "XXL", "FULL"):
            _composed(share_type, size, small, medium)

        assert queries() == with_one
