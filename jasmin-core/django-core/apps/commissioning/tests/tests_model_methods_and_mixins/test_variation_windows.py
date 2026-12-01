"""A subscription's term and a gross price lie within their share type
variation, and a variation's window, once narrowed, still holds its
subscriptions and the weekly demand imported for it. Each is judged only on a
change that could break it, so stored rows that already break it stay
savable.

The test variation runs from Monday 2 March to Sunday 28 June 2026.
"""

from __future__ import annotations

import datetime

import pytest
import time_machine

from apps.commissioning.errors import (
    ShareTypeStartMoveStrandsVariation,
    ShareTypeVariationChangeStrandsImportedDemand,
    ShareTypeVariationGrossPriceOutsideVariation,
    ShareTypeVariationShorteningStrandsSubscriptions,
    ShareTypeVariationStartMoveStrandsSubscriptions,
    SubscriptionOutsideShareTypeVariation,
)
from apps.commissioning.models import (
    ExternalShareDemand,
    ShareImportBatch,
    ShareTypeVariationGrossPrice,
    Subscription,
)
from apps.commissioning.tests.factories import (
    DeliveryStationDayFactory,
    ShareTypeVariationFactory,
    ShareTypeVariationGrossPriceFactory,
    SubscriptionFactory,
)

START = datetime.date(2026, 3, 2)
END = datetime.date(2026, 6, 28)


@pytest.fixture(autouse=True)
def _frozen_clock():
    # A Monday away from any year boundary, before the variation starts.
    with time_machine.travel(datetime.datetime(2026, 2, 2, 12, 0), tick=False):
        yield


@pytest.fixture
def variation(tenant):
    return ShareTypeVariationFactory(valid_from=START, valid_until=END)


def _subscription(variation, valid_from=START, valid_until=END):
    return SubscriptionFactory(
        share_type_variation=variation, valid_from=valid_from, valid_until=valid_until
    )


def _imported_demand(variation, year, week, *, is_estimate=False):
    return ExternalShareDemand.objects.create(
        is_estimate=is_estimate,
        batch=ShareImportBatch.objects.create(
            year=year,
            delivery_week=week,
            file_checksum="0" * 64,
            original_filename="demand.csv",
            status=ShareImportBatch.STATUS_APPLIED,
        ),
        year=year,
        delivery_week=week,
        delivery_station_day=DeliveryStationDayFactory(),
        share_type_variation=variation,
        quantity=5,
    )


@pytest.mark.django_db
class TestSubscriptionWithinItsVariation:
    def test_a_subscription_within_its_variation_is_saved(self, variation):
        assert _subscription(variation).pk

    def test_a_subscription_starting_before_its_variation_is_refused(self, variation):
        with pytest.raises(SubscriptionOutsideShareTypeVariation) as refused:
            _subscription(variation, valid_from=datetime.date(2026, 2, 23))

        assert refused.value.code == "subscription.outside_share_type_variation"
        assert refused.value.field == "valid_from"

    def test_a_subscription_ending_after_its_variation_is_refused(self, variation):
        with pytest.raises(SubscriptionOutsideShareTypeVariation) as refused:
            _subscription(variation, valid_until=datetime.date(2026, 7, 5))

        assert refused.value.field == "valid_until"

    def test_moving_a_saved_start_before_the_variation_is_refused(self, variation):
        subscription = _subscription(variation)
        subscription.valid_from = datetime.date(2026, 2, 23)

        with pytest.raises(SubscriptionOutsideShareTypeVariation):
            subscription.save()

    def test_a_subscription_already_outside_still_saves_and_shortens(self, variation):
        subscription = _subscription(variation)
        Subscription.objects.filter(pk=subscription.pk).update(
            valid_from=datetime.date(2026, 2, 23),
            valid_until=datetime.date(2026, 7, 12),
        )
        subscription.refresh_from_db()

        subscription.cancellation_reason = "Moving away"
        subscription.save()
        subscription.valid_until = datetime.date(2026, 7, 5)
        subscription.save()

        subscription.refresh_from_db()
        assert subscription.valid_until == datetime.date(2026, 7, 5)

    def test_a_draft_moved_to_a_variation_starting_later_is_refused(self, variation):
        draft = _subscription(variation)
        assert not draft.admin_confirmed
        draft.share_type_variation = ShareTypeVariationFactory(
            share_type=variation.share_type, valid_from=datetime.date(2026, 4, 6)
        )

        with pytest.raises(SubscriptionOutsideShareTypeVariation):
            draft.save()


@pytest.mark.django_db
class TestVariationHoldsItsChildren:
    def test_a_successor_closes_a_variation_over_a_rejected_subscription(self, tenant):
        variation = ShareTypeVariationFactory(valid_from=START)
        subscription = _subscription(variation)
        Subscription.objects.filter(pk=subscription.pk).update(
            admin_rejected_at=datetime.datetime(2026, 2, 2, tzinfo=datetime.UTC)
        )

        ShareTypeVariationFactory(
            share_type=variation.share_type,
            size=variation.size,
            valid_from=datetime.date(2026, 5, 4),
        )

        variation.refresh_from_db()
        assert variation.valid_until == datetime.date(2026, 5, 3)

    def test_a_rejected_subscription_holds_no_variation_back(self, variation):
        subscription = _subscription(variation)
        Subscription.objects.filter(pk=subscription.pk).update(
            admin_rejected_at=datetime.datetime(2026, 2, 2, tzinfo=datetime.UTC)
        )
        variation.valid_until = datetime.date(2026, 5, 31)

        variation.save()

        variation.refresh_from_db()
        assert variation.valid_until == datetime.date(2026, 5, 31)

    def test_estimated_demand_holds_no_variation_back(self, variation):
        _imported_demand(variation, 2026, 25, is_estimate=True)
        variation.valid_until = datetime.date(2026, 5, 31)

        variation.save()

        variation.refresh_from_db()
        assert variation.valid_until == datetime.date(2026, 5, 31)

    def test_shortening_below_a_subscription_is_refused(self, variation):
        _subscription(variation)
        variation.valid_until = datetime.date(2026, 5, 31)

        with pytest.raises(ShareTypeVariationShorteningStrandsSubscriptions):
            variation.save()

    def test_a_later_start_past_a_subscription_is_refused(self, variation):
        _subscription(variation)
        variation.valid_from = datetime.date(2026, 3, 9)

        with pytest.raises(ShareTypeVariationStartMoveStrandsSubscriptions) as refused:
            variation.save()

        assert refused.value.code == (
            "share_type_variation.start_move_strands_subscriptions"
        )

    def test_a_variation_a_subscription_already_outlives_still_saves(self, variation):
        subscription = _subscription(variation)
        Subscription.objects.filter(pk=subscription.pk).update(
            valid_until=datetime.date(2026, 7, 12)
        )

        variation.sort_order = 3
        variation.save()

        variation.refresh_from_db()
        assert variation.sort_order == 3

    @pytest.mark.parametrize(
        "change, week",
        [
            ({"valid_until": datetime.date(2026, 5, 31)}, (2026, 25)),
            ({"valid_from": datetime.date(2026, 3, 9)}, (2026, 10)),
        ],
    )
    def test_narrowing_past_imported_demand_is_refused(self, variation, change, week):
        _imported_demand(variation, *week)
        for field, value in change.items():
            setattr(variation, field, value)

        with pytest.raises(ShareTypeVariationChangeStrandsImportedDemand):
            variation.save()

    def test_narrowing_beside_imported_demand_is_saved(self, variation):
        _imported_demand(variation, 2026, 22)
        variation.valid_until = datetime.date(2026, 5, 31)

        variation.save()

        variation.refresh_from_db()
        assert variation.valid_until == datetime.date(2026, 5, 31)


@pytest.mark.django_db
class TestShareTypeHoldsItsVariations:
    def test_a_later_start_past_a_variation_is_refused(self, variation):
        share_type = variation.share_type
        share_type.valid_from = datetime.date(2026, 3, 9)

        with pytest.raises(ShareTypeStartMoveStrandsVariation) as refused:
            share_type.save()

        assert refused.value.code == "share_type.start_move_strands_variation"

    def test_a_later_start_up_to_its_variations_is_saved(self, variation):
        share_type = variation.share_type
        share_type.valid_from = START

        share_type.save()

        share_type.refresh_from_db()
        assert share_type.valid_from == START


@pytest.mark.django_db
class TestGrossPriceWithinItsVariation:
    @pytest.mark.parametrize(
        "window, field",
        [
            ({"valid_from": datetime.date(2026, 2, 23)}, "valid_from"),
            ({"valid_from": datetime.date(2026, 6, 29)}, "valid_from"),
            (
                {"valid_from": START, "valid_until": datetime.date(2026, 7, 5)},
                "valid_until",
            ),
        ],
    )
    def test_a_price_outside_its_variation_is_refused(self, variation, window, field):
        with pytest.raises(ShareTypeVariationGrossPriceOutsideVariation) as refused:
            ShareTypeVariationGrossPriceFactory(
                share_type_variation=variation, **window
            )

        assert (
            refused.value.code == "share_type_variation.gross_price_outside_variation"
        )
        assert refused.value.field == field

    def test_an_open_price_ends_with_its_variation_and_a_successor_closes_it(
        self, variation
    ):
        first = ShareTypeVariationGrossPriceFactory(
            share_type_variation=variation, valid_from=START
        )

        ShareTypeVariationGrossPriceFactory(
            share_type_variation=variation, valid_from=datetime.date(2026, 5, 4)
        )

        first.refresh_from_db()
        assert first.valid_until == datetime.date(2026, 5, 3)

    def test_a_price_already_outside_still_saves(self, variation):
        price = ShareTypeVariationGrossPriceFactory(
            share_type_variation=variation, valid_from=START
        )
        ShareTypeVariationGrossPrice.objects.filter(pk=price.pk).update(
            valid_from=datetime.date(2026, 2, 23)
        )
        price.refresh_from_db()

        price.price_per_delivery = price.price_per_delivery + 1
        price.save()

    def test_moving_a_saved_end_past_its_variation_is_refused(self, variation):
        price = ShareTypeVariationGrossPriceFactory(
            share_type_variation=variation,
            valid_from=START,
            valid_until=datetime.date(2026, 5, 31),
        )
        price.valid_until = datetime.date(2026, 7, 5)

        with pytest.raises(ShareTypeVariationGrossPriceOutsideVariation) as refused:
            price.save()

        assert refused.value.field == "valid_until"
