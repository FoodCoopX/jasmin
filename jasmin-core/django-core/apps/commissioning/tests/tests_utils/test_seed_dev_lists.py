"""``seed_dev_lists`` fills a dev tenant's lists through the app's services,
refuses to run outside DEBUG, and adds nothing on a second run."""

from __future__ import annotations

from datetime import datetime
from io import StringIO

import pytest
import time_machine
from django.core.management import call_command
from django.core.management.base import CommandError

from apps.commissioning.management.dev_lists.catalogue import MEMBER_EMAIL_DOMAIN
from apps.commissioning.models import (
    Forecast,
    MarketPrice,
    Member,
    OrderContent,
    ShareArticle,
    ShareContent,
    Subscription,
)
from apps.shared.tenants.models import RateLimitedAction
from apps.shared.tenants.rate_limits import DEFAULT_ACTION_RATE_LIMITS

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _monday():
    """A Monday well inside an ISO year, so both seeded weeks lie ahead."""
    with time_machine.travel(datetime(2031, 3, 3, 12, 0), tick=False):
        yield


@pytest.fixture
def confirmations_uncapped(monkeypatch):
    """The per-minute cap on confirmations would make the seed wait a minute."""
    monkeypatch.setitem(
        DEFAULT_ACTION_RATE_LIMITS,
        RateLimitedAction.SUBSCRIPTION_CONFIRMATION,
        {"weekly": 10_000, "per_minute": 10_000},
    )


def _counts() -> dict[str, int]:
    return {
        "members": Member.objects.filter(
            email__endswith=f"@{MEMBER_EMAIL_DOMAIN}"
        ).count(),
        "subscriptions": Subscription.objects.count(),
        "articles": ShareArticle.objects.count(),
        "forecasts": Forecast.objects.count(),
        "share_contents": ShareContent.objects.count(),
        "order_lines": OrderContent.objects.count(),
        "market_prices": MarketPrice.objects.count(),
    }


def test_refuses_without_debug(tenant, settings):
    settings.DEBUG = False

    with pytest.raises(CommandError, match="DEBUG=False"):
        call_command("seed_dev_lists")


def test_seeds_the_lists_once(tenant, settings, confirmations_uncapped):
    settings.DEBUG = True
    call_command("seed_test_users", stdout=StringIO())

    first_output = StringIO()
    call_command("seed_dev_lists", stdout=first_output)
    first = _counts()
    second_output = StringIO()
    call_command("seed_dev_lists", stdout=second_output)

    assert "waiting a minute" not in first_output.getvalue()
    assert first["members"] > 30
    assert first["forecasts"] > 0
    assert first["share_contents"] > 0
    assert first["order_lines"] > 0
    assert first["market_prices"] > 0
    assert _counts() == first
    assert "0 forecasts, 0 articles planned, 0 order lines" in (
        second_output.getvalue()
    )
