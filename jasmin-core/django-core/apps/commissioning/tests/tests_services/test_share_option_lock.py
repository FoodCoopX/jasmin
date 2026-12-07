"""Share types without a share option, and the lock on a planned one's option."""

from __future__ import annotations

import datetime

import pytest

from apps.commissioning.errors import ShareTypeShareOptionLocked, TimeBoundOverlap
from apps.commissioning.models import ShareType
from apps.commissioning.models.choices import ShareOptions
from apps.commissioning.tests.factories import (
    DefaultShareContentFactory,
    ShareContentFactory,
    ShareFactory,
    ShareTypeFactory,
    ShareTypeVariationFactory,
)

_START = datetime.date(2026, 1, 5)


def _without_option(name: str, valid_from: datetime.date = _START) -> ShareType:
    share_type = ShareType(
        name=name, short_name=name, valid_from=valid_from, delivery_cycle="WEEKLY"
    )
    share_type.save()
    return share_type


def _free_option() -> str:
    """An option no share type of the test schema uses."""
    used = set(ShareType.objects.values_list("share_option", flat=True))
    free = [option for option in ShareOptions.values if option not in used]
    if not free:
        pytest.skip("every share option is taken in the test schema")
    return free[0]


@pytest.mark.django_db
class TestShareTypesWithoutOption:
    def test_several_run_at_once(self, tenant):
        first = _without_option("Fleischanteil")
        second = _without_option("Brotanteil")
        first.refresh_from_db()
        assert first.valid_until is None
        assert second.valid_until is None

    def test_a_later_one_does_not_succeed_an_earlier_one(self, tenant):
        earlier = _without_option("Fleischanteil")
        _without_option("Brotanteil", valid_from=_START + datetime.timedelta(weeks=4))
        earlier.refresh_from_db()
        assert earlier.valid_until is None

    def test_one_leaves_the_running_share_type_of_an_option_alone(self, tenant):
        running = ShareTypeFactory(share_option="HARVEST_SHARE")
        valid_until = running.valid_until
        _without_option(
            "Fleischanteil", valid_from=_START + datetime.timedelta(weeks=4)
        )
        running.refresh_from_db()
        assert running.valid_until == valid_until


@pytest.mark.django_db
class TestPickingTheOption:
    def test_a_share_type_without_one_gets_a_free_option(self, tenant):
        share_type = _without_option("Fleischanteil")
        option = _free_option()
        share_type.share_option = option
        share_type.save()
        share_type.refresh_from_db()
        assert share_type.share_option == option

    def test_an_option_another_share_type_runs_under_is_refused(self, tenant):
        running = ShareTypeFactory(share_option="HONEY_SHARE")
        share_type = _without_option("Honiganteil", valid_from=running.valid_from)
        share_type.share_option = "HONEY_SHARE"
        with pytest.raises(TimeBoundOverlap):
            share_type.save()

    def test_a_planned_share_type_keeps_its_option(self, tenant):
        share_type = _without_option("Gemüseanteil")
        share_type.share_option = _free_option()
        share_type.save()
        variation = ShareTypeVariationFactory(share_type=share_type, size="M")
        ShareContentFactory(share=ShareFactory(share_type_variation=variation))
        share_type.share_option = _free_option()
        with pytest.raises(ShareTypeShareOptionLocked):
            share_type.save()

    def test_the_first_pick_is_allowed_after_contents_are_planned(self, tenant):
        share_type = _without_option("Fleischanteil")
        variation = ShareTypeVariationFactory(share_type=share_type, size="M")
        ShareContentFactory(share=ShareFactory(share_type_variation=variation))
        option = _free_option()
        share_type.share_option = option
        share_type.save()
        share_type.refresh_from_db()
        assert share_type.share_option == option

    def test_default_contents_lock_it_too(self, tenant):
        share_type = _without_option("Gemüseanteil")
        share_type.share_option = _free_option()
        share_type.save()
        variation = ShareTypeVariationFactory(share_type=share_type, size="M")
        DefaultShareContentFactory(share_type_variation=variation)
        share_type.share_option = _free_option()
        with pytest.raises(ShareTypeShareOptionLocked):
            share_type.save()

    def test_a_planned_share_type_stays_editable_otherwise(self, tenant):
        share_type = _without_option("Gemüseanteil")
        share_type.share_option = _free_option()
        share_type.save()
        variation = ShareTypeVariationFactory(share_type=share_type, size="M")
        ShareContentFactory(share=ShareFactory(share_type_variation=variation))
        share_type.short_name = "GEM"
        share_type.save()
        share_type.refresh_from_db()
        assert share_type.short_name == "GEM"


@pytest.mark.django_db
class TestShareTypesApi:
    def test_the_office_picks_the_option(self, tenant, api_client):
        share_type = _without_option("Fleischanteil")
        option = _free_option()

        response = api_client.patch(
            f"/api/commissioning/share_types/{share_type.id}/",
            {"share_option": option},
            format="json",
        )

        assert response.status_code == 200
        share_type.refresh_from_db()
        assert share_type.share_option == option
