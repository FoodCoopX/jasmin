"""A virtual size's components follow their physical size's succession chain:
in a week a component packs as the member of its chain running then, once per
chain however many components name its members, and in a week no member runs,
as the size it names.

The physical size M runs from Monday 5 January 2026; its successor from Monday
6 April 2026 (ISO week 15) closes it on Sunday 5 April.
"""

from __future__ import annotations

import datetime
from contextlib import contextmanager
from decimal import Decimal
from io import StringIO
from unittest import mock

import pytest
import time_machine
from django.core.management import call_command
from django.urls import reverse
from rest_framework import status

from apps.commissioning.models import (
    ShareDelivery,
    ShareTypeVariation,
    VirtualVariationComponent,
)
from apps.commissioning.models.choices import ShareTypeVariationSizeOptions
from apps.commissioning.services.packing_list_boxes_matrix_service import (
    PackingListBoxesMatrixService,
)
from apps.commissioning.services.planning_subscriber_counts import (
    subscriber_counts_by_variation,
)
from apps.commissioning.services.recompute import (
    _expand_to_dependent_physical_shares,
    recompute_chain_shares,
    recompute_shares,
)
from apps.commissioning.tests.demand_modes import (
    DEMAND_MODES,
    add_demand,
    booked,
    use_demand_mode,
)
from apps.commissioning.tests.factories import (
    DeliveryStationDayFactory,
    MemberFactory,
    ShareArticleFactory,
    ShareContentFactory,
    ShareDeliveryFactory,
    ShareFactory,
    SharesDeliveryDayFactory,
    ShareTypeVariationFactory,
    StorageFactory,
    SubscriptionFactory,
)
from apps.commissioning.utils.share_type_variation_amounts import (
    VirtualComponents,
    batch_get_physical_variation_totals_for_weeks,
    fold_virtual_ids_to_physical,
    succession_chains,
)

YEAR = 2026
SPRING_WEEK = 10
SUMMER_WEEK = 20
SUCCESSOR_START = datetime.date(2026, 4, 6)


@pytest.fixture
def season_change(tenant):
    """The physical size, its successor and a virtual size made of it."""
    first = ShareTypeVariationFactory(valid_from=datetime.date(2026, 1, 5))
    successor = ShareTypeVariationFactory(
        share_type=first.share_type, size=first.size, valid_from=SUCCESSOR_START
    )
    virtual = ShareTypeVariationFactory(variation_type="virtual")
    VirtualVariationComponent.objects.create(
        virtual_variation=virtual, physical_variation=first, quantity=Decimal("2")
    )
    return first, successor, virtual


def _parts(parts):
    return [(physical.pk, quantity) for physical, quantity in parts]


def _share_in_summer(variation):
    return ShareFactory(
        year=YEAR, delivery_week=SUMMER_WEEK, share_type_variation=variation
    )


@contextmanager
def _recomputed_shares():
    """The ids of the shares handed to the recompute, on a clock that makes
    week 5 of 2026 the first one still written to."""
    recomputed: set[str] = set()
    with (
        time_machine.travel(datetime.datetime(2026, 2, 2, 12, 0), tick=False),
        mock.patch(
            "apps.commissioning.services.recompute.recompute_shares",
            side_effect=lambda share_ids, **_: recomputed.update(share_ids),
        ),
    ):
        yield recomputed


@pytest.mark.django_db
class TestVirtualComponents:
    @pytest.mark.parametrize(
        "week, member",
        [
            (SPRING_WEEK, "first"),
            (14, "first"),
            (15, "successor"),
            (SUMMER_WEEK, "successor"),
        ],
    )
    def test_a_component_packs_as_the_member_running_in_the_week(
        self, season_change, week, member
    ):
        first, successor, virtual = season_change
        sizes = {"first": first, "successor": successor}

        parts = VirtualComponents.of({virtual.pk}).in_week(virtual.pk, YEAR, week)

        assert _parts(parts) == [(sizes[member].pk, Decimal("2"))]

    def test_a_component_naming_the_successor_packs_as_its_predecessor_before_it(
        self, season_change
    ):
        first, successor, virtual = season_change
        VirtualVariationComponent.objects.filter(virtual_variation=virtual).update(
            physical_variation=successor
        )

        parts = VirtualComponents.of({virtual.pk}).in_week(
            virtual.pk, YEAR, SPRING_WEEK
        )

        assert _parts(parts) == [(first.pk, Decimal("2"))]

    def test_in_a_week_no_member_runs_a_component_packs_as_the_size_it_names(
        self, season_change
    ):
        first, _successor, virtual = season_change

        components = VirtualComponents.of({virtual.pk})

        assert _parts(components.in_week(virtual.pk, 2025, 50)) == [
            (first.pk, Decimal("2"))
        ]
        assert _parts(components.in_week(virtual.pk, None, None)) == [
            (first.pk, Decimal("2"))
        ]

    @pytest.mark.parametrize(
        "week, member, quantity",
        [
            (SPRING_WEEK, "first", "1"),
            (SUMMER_WEEK, "successor", "3"),
            (30, "third", "3"),
        ],
    )
    def test_components_on_one_chain_count_once_each_week(
        self, season_change, week, member, quantity
    ):
        """The component naming the running member holds; after the last one
        named, the newest carries on."""
        first, successor, virtual = season_change
        third = ShareTypeVariationFactory(
            share_type=first.share_type,
            size=first.size,
            valid_from=datetime.date(2026, 7, 6),
        )
        VirtualVariationComponent.objects.filter(virtual_variation=virtual).update(
            quantity=Decimal("1")
        )
        VirtualVariationComponent.objects.create(
            virtual_variation=virtual,
            physical_variation=successor,
            quantity=Decimal("3"),
        )
        sizes = {"first": first, "successor": successor, "third": third}

        parts = VirtualComponents.of({virtual.pk}).in_week(virtual.pk, YEAR, week)

        assert _parts(parts) == [(sizes[member].pk, Decimal(quantity))]

    def test_over_term_counts_components_on_one_chain_once_per_member(
        self, season_change
    ):
        first, successor, virtual = season_change
        VirtualVariationComponent.objects.create(
            virtual_variation=virtual,
            physical_variation=successor,
            quantity=Decimal("3"),
        )

        parts = VirtualComponents.feeding({first.pk, successor.pk}).over_term(
            virtual.pk
        )

        assert sorted(_parts(parts)) == sorted(
            [(first.pk, Decimal("2")), (successor.pk, Decimal("3"))]
        )

    def test_feeding_resolves_onto_the_asked_sizes_only(self, season_change):
        _first, successor, virtual = season_change
        components = VirtualComponents.feeding({successor.pk})

        assert components.virtual_ids() == {virtual.pk}
        assert components.in_week(virtual.pk, YEAR, SPRING_WEEK) == []
        assert _parts(components.in_week(virtual.pk, YEAR, SUMMER_WEEK)) == [
            (successor.pk, Decimal("2"))
        ]

    @pytest.mark.parametrize(
        "virtual_until, expected",
        [(datetime.date(2026, 3, 29), {"first"}), (None, {"first", "successor"})],
    )
    def test_over_term_reaches_the_members_running_with_the_virtual_size(
        self, season_change, virtual_until, expected
    ):
        first, successor, virtual = season_change
        ShareTypeVariation.objects.filter(pk=virtual.pk).update(
            valid_until=virtual_until
        )
        names = {first.pk: "first", successor.pk: "successor"}

        parts = VirtualComponents.feeding({first.pk, successor.pk}).over_term(
            virtual.pk
        )

        assert {names[physical.pk] for physical, _ in parts} == expected

    def test_the_chains_hold_every_member_of_the_asked_sizes(self, season_change):
        first, successor, _virtual = season_change
        other = ShareTypeVariationFactory(share_type=first.share_type)

        chains = succession_chains({successor.pk})

        assert set(chains) == {first.pk, successor.pk}
        assert other.pk not in chains


@pytest.mark.django_db
class TestVirtualDemandAfterASuccession:
    def _deliver(self, virtual, week):
        day = SharesDeliveryDayFactory(
            day_number=2, valid_from=datetime.date(2025, 12, 29)
        )
        station_day = DeliveryStationDayFactory(
            delivery_day=day, valid_from=datetime.date(2025, 12, 29)
        )
        subscription = SubscriptionFactory(
            member=MemberFactory(),
            share_type_variation=virtual,
            default_delivery_station_day=station_day,
        )
        share = ShareFactory(
            year=YEAR,
            delivery_week=week,
            delivery_day=day,
            share_type_variation=virtual,
        )
        ShareDeliveryFactory(
            share=share, delivery_station_day=station_day, subscription=subscription
        )
        return day

    def test_the_successor_packs_the_virtual_demand_of_its_weeks(self, season_change):
        _first, successor, virtual = season_change
        day = self._deliver(virtual, SUMMER_WEEK)

        totals = batch_get_physical_variation_totals_for_weeks(
            [successor], YEAR, [SUMMER_WEEK]
        )

        assert totals[SUMMER_WEEK]["basic"][(day.pk, successor.pk)] == 2

    def test_a_recompute_of_a_virtual_share_reaches_the_successors_share(
        self, season_change
    ):
        first, successor, virtual = season_change
        day = SharesDeliveryDayFactory(
            day_number=2, valid_from=datetime.date(2025, 12, 29)
        )
        shares = {
            variation.pk: ShareFactory(
                year=YEAR,
                delivery_week=SUMMER_WEEK,
                delivery_day=day,
                share_type_variation=variation,
            ).pk
            for variation in (first, successor, virtual)
        }

        expanded = _expand_to_dependent_physical_shares({shares[virtual.pk]})

        assert expanded == {shares[virtual.pk], shares[successor.pk]}

    def test_the_boxes_pack_a_virtual_size_as_the_successor(
        self, season_change, django_assert_num_queries
    ):
        _first, successor, virtual = season_change
        self._deliver(virtual, SUMMER_WEEK)
        deliveries = list(
            ShareDelivery.objects.select_related(
                "share__share_type_variation__share_type"
            )
        )

        parts_by_virtual = PackingListBoxesMatrixService._virtual_component_map(
            deliveries, YEAR, SUMMER_WEEK
        )

        assert _parts(parts_by_virtual[virtual.pk]) == [(successor.pk, Decimal("2"))]
        with django_assert_num_queries(0):
            assert parts_by_virtual[virtual.pk][0][0].share_type == successor.share_type

    def test_the_planning_counts_a_virtual_size_on_each_member_it_runs_with(
        self, season_change
    ):
        first, successor, virtual = season_change
        SubscriptionFactory(share_type_variation=virtual)

        counts = subscriber_counts_by_variation(
            {first.pk, successor.pk}, datetime.date(2026, 2, 2)
        )

        assert counts == {first.pk: Decimal("2"), successor.pk: Decimal("2")}

    def test_a_chain_recompute_reaches_the_successors_shares(self, season_change):
        first, successor, _virtual = season_change
        successor_share = _share_in_summer(successor)

        with _recomputed_shares() as recomputed:
            recompute_chain_shares({first.pk})

        assert successor_share.pk in recomputed

    @pytest.mark.parametrize(
        "change, recomputed",
        [({"valid_until": "2026-12-27"}, True), ({"sort_order": 3}, False)],
    )
    def test_moving_a_sizes_window_recomputes_its_chain(
        self, api_client, season_change, change, recomputed
    ):
        _first, successor, _virtual = season_change
        successor_share = _share_in_summer(successor)

        with _recomputed_shares() as recomputed_ids:
            resp = api_client.patch(
                reverse("share_type_variation-detail", args=[successor.pk]),
                change,
                format="json",
            )

        assert resp.status_code == status.HTTP_200_OK
        assert (successor_share.pk in recomputed_ids) is recomputed

    def test_moving_a_size_to_another_chain_recomputes_the_chain_it_left(
        self, api_client, season_change
    ):
        first, successor, _virtual = season_change
        first_share = _share_in_summer(first)
        free_size = next(
            size
            for size in ShareTypeVariationSizeOptions.values
            if not ShareTypeVariation.objects.filter(
                share_type=first.share_type, size=size
            ).exists()
        )

        with _recomputed_shares() as recomputed:
            resp = api_client.patch(
                reverse("share_type_variation-detail", args=[successor.pk]),
                {"size": free_size},
                format="json",
            )

        assert resp.status_code == status.HTTP_200_OK
        assert first_share.pk in recomputed

    @pytest.mark.parametrize("under_a_virtual_size", [True, False])
    def test_a_successor_recomputes_the_shares_it_takes_over(
        self, api_client, tenant, under_a_virtual_size
    ):
        """Only where a virtual size has a component on the chain."""
        first = ShareTypeVariationFactory(valid_from=datetime.date(2026, 1, 5))
        if under_a_virtual_size:
            VirtualVariationComponent.objects.create(
                virtual_variation=ShareTypeVariationFactory(variation_type="virtual"),
                physical_variation=first,
                quantity=Decimal("1"),
            )
        first_share = _share_in_summer(first)

        with _recomputed_shares() as recomputed:
            resp = api_client.post(
                reverse("share_type_variation-list"),
                {
                    "share_type": first.share_type_id,
                    "size": first.size,
                    "valid_from": SUCCESSOR_START.isoformat(),
                },
                format="json",
            )

        assert resp.status_code == status.HTTP_201_CREATED, resp.data
        assert (first_share.pk in recomputed) is under_a_virtual_size

    def test_deleting_a_successor_recomputes_the_rest_of_its_chain(
        self, api_client, season_change
    ):
        first, successor, _virtual = season_change
        first_share = _share_in_summer(first)

        with _recomputed_shares() as recomputed:
            resp = api_client.delete(
                reverse("share_type_variation-detail", args=[successor.pk])
            )

        assert resp.status_code == status.HTTP_204_NO_CONTENT
        assert first_share.pk in recomputed

    def test_the_command_recomputes_the_successors_and_the_composed_sizes_shares(
        self, season_change, tenant
    ):
        _first, successor, virtual = season_change
        successor_share = _share_in_summer(successor)
        virtual_share = ShareFactory(
            year=YEAR,
            delivery_week=SUMMER_WEEK,
            delivery_day=successor_share.delivery_day,
            share_type_variation=virtual,
        )

        with _recomputed_shares() as recomputed:
            call_command(
                "recompute_virtual_size_shares",
                tenant=tenant.schema_name,
                stdout=StringIO(),
            )

        assert {successor_share.pk, virtual_share.pk} <= recomputed

    def test_the_overview_folds_a_virtual_size_onto_the_running_member(
        self, season_change
    ):
        first, successor, virtual = season_change

        assert fold_virtual_ids_to_physical({virtual.pk}, YEAR, SUMMER_WEEK) == {
            successor.pk
        }
        assert fold_virtual_ids_to_physical({virtual.pk}, YEAR, SPRING_WEEK) == {
            first.pk
        }


@pytest.mark.django_db
class TestTheStockOfASizeComposedAfterItsPlanning:
    """One article is planned with 1 kg for the sizes S and L at one station,
    which takes one share of each in week 10: 2 kg, and 3 kg once L packs as
    two S."""

    WEEK = 10

    @pytest.fixture(autouse=True)
    def _frozen_clock(self):
        with time_machine.travel(datetime.datetime(2026, 2, 2, 12, 0), tick=False):
            yield

    @pytest.fixture(params=DEMAND_MODES)
    def sizes(self, request, tenant, settings):
        use_demand_mode(request.param, tenant, settings)
        StorageFactory(is_short_term_harvest_storage=True)
        day = SharesDeliveryDayFactory()
        station_day = DeliveryStationDayFactory(delivery_day=day)
        article = ShareArticleFactory()
        small = ShareTypeVariationFactory(size="S")
        large = ShareTypeVariationFactory(size="L", share_type=small.share_type)
        shares = []
        for size in (small, large):
            share = ShareFactory(
                year=YEAR,
                delivery_week=self.WEEK,
                delivery_day=day,
                share_type_variation=size,
            )
            ShareContentFactory(
                share=share,
                share_article=article,
                delivery_station=station_day.delivery_station,
                amount=Decimal("1"),
            )
            add_demand(request.param, station_day, size, self.WEEK, 1)
            shares.append(share.pk)
        recompute_shares(shares)
        assert self._booked(small, large) == (1, 1)
        return small, large

    @staticmethod
    def _booked(*sizes):
        return tuple(booked(share__share_type_variation=size) for size in sizes)

    @staticmethod
    def _compose(api_client, large, *parts):
        resp = api_client.post(
            reverse("virtual_variation_components-list"),
            {
                "virtual_variation": large.pk,
                "components": [
                    {"physical_variation": size.pk, "quantity": quantity}
                    for size, quantity in parts
                ],
            },
            format="json",
        )
        assert resp.status_code in (status.HTTP_200_OK, status.HTTP_201_CREATED)

    def test_composing_moves_the_sizes_demand_to_its_components(
        self, api_client, sizes
    ):
        small, large = sizes

        self._compose(api_client, large, (small, 2))
        assert self._booked(small, large) == (3, 0)

        self._compose(api_client, large, (small, 3))
        assert self._booked(small, large) == (4, 0)

    def test_dissolving_brings_the_demand_back(self, api_client, sizes):
        small, large = sizes
        self._compose(api_client, large, (small, 2))

        self._compose(api_client, large)

        assert self._booked(small, large) == (1, 1)

    def test_the_command_repairs_a_size_counted_twice(self, api_client, sizes, tenant):
        small, large = sizes
        with mock.patch(
            "apps.commissioning.viewsets.shares_viewsets.recompute_chain_shares"
        ):
            self._compose(api_client, large, (small, 2))
        assert self._booked(small, large) == (1, 1)

        call_command(
            "recompute_virtual_size_shares",
            tenant=tenant.schema_name,
            stdout=StringIO(),
        )

        assert self._booked(small, large) == (3, 0)
