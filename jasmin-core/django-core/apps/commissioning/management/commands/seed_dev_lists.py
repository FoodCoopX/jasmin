"""Fill a dev tenant so every printed list has rich data this week and next.

Runs inside one tenant schema:

    python manage.py tenant_command seed_dev_lists --schema=test

Builds on what the tenant has and adds, for the current ISO week and the next:

  * December produce (catalogue in ``dev_lists/catalogue.py``) as share
    articles with packaging units and crates, some bought in from three
    suppliers, and a honey share whose only article is bought in, so the
    variation totals show a share type the farm doesn't harvest for;
  * a forecast for every harvested article, most with a plot and bed and some
    with a note, and the share contents the planning page would save — kilos
    with decimals, whole pieces and bunches, some washed, some cleaned — in
    the harvest, fruit and honey shares;
  * four reseller customers whose orders on the week's last delivery day hold
    the reseller-only produce, a size the shares don't come in and some notes,
    so the harvest list of that day's harvest runs past 40 rows;
  * 36 members, most at the station of the last delivery day with the most
    room (its sheets run onto a second page), with subscriptions confirmed as
    the office confirms them and fruit, bread or honey on top for some;
  * a market price for every active PLU, some changed from the week before.

The amounts go through the planning, forecast and order services, so the
theoretical harvest, washing, cleaning and purchase amounts are computed as
in the app. A harvest, washing or cleaning day already past keeps no amounts,
so this week's earlier lists stay empty; next week's are complete.

Subscription confirmations are capped at 30 a minute; the seed waits the cap
out, so a first run takes a few minutes.

Idempotent: rows are looked up by name, email or their week's natural key
before they are created, and an article the tenant already planned or ordered
in a week is left as it is. Nothing is deleted or finalized.

Dev only: refuses to run when ``DEBUG`` is False.
"""

from __future__ import annotations

from typing import Any

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from isoweek import Week

from apps.commissioning.management.dev_lists.market import seed_market_prices
from apps.commissioning.management.dev_lists.members import seed_members
from apps.commissioning.management.dev_lists.orders import order_week
from apps.commissioning.management.dev_lists.planning import plan_week
from apps.commissioning.management.dev_lists.structure import build_farm_setup


class Command(BaseCommand):
    help = "Seed this and next week's lists of a dev tenant with rich data."

    def handle(self, *args: Any, **opts: Any) -> None:
        if not settings.DEBUG:
            raise CommandError(
                "seed_dev_lists is a development helper and refuses to run with "
                "DEBUG=False."
            )
        current = Week.withdate(timezone.localdate())
        weeks = [current, current + 1]
        with transaction.atomic():
            setup = build_farm_setup(current.monday())
        members = seed_members(setup, current.monday(), self.stdout.write)
        self.stdout.write(
            f"members: {members.members} new, {members.subscriptions} "
            f"subscriptions, {members.without_room} without room"
        )
        for week in weeks:
            with transaction.atomic():
                plan = plan_week(setup, week)
                order_lines = order_week(setup, week)
            self.stdout.write(
                f"week {week.week}/{week.year}: {plan.forecasts} forecasts, "
                f"{plan.planned_articles} articles planned, "
                f"{order_lines} order lines"
            )
        with transaction.atomic():
            prices = seed_market_prices(setup, weeks)
        self.stdout.write(self.style.SUCCESS(f"market prices: {prices} new"))
