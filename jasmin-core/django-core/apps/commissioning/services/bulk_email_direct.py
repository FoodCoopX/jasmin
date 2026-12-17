"""Bulk emails sent within the request, for deployments without background jobs
(``has_email_records``).

A request sends for a few seconds and hands the rest back as ``remaining_ids``;
the client asks again with those, so no request runs into the web server's
timeout however long the selection is.
"""

from __future__ import annotations

import time
from collections.abc import Callable
from typing import Any

from apps.shared.errors import JobAlreadyRunning
from core.db_locks import try_advisory_session_lock

from ..models import Order

# Counted before each group, so a request takes this long plus one group.
# Gunicorn kills a worker after 30 seconds by default.
SEND_BUDGET_SECONDS = 10


def send_within_request(
    kind: str,
    groups: list[list[str]],
    send: Callable[[list[str]], dict[str, Any]],
) -> dict[str, Any]:
    """Run ``send`` on one group of ids after the other until the time is up,
    the first one always, and add up the results. The ids of the groups left
    over are ``remaining_ids``.

    Never call it inside ``transaction.atomic``: the record of each email sent
    has to be committed before the next one goes out, or a killed worker would
    roll them all back and the emails would go out again.

    Raises ``JobAlreadyRunning`` while another request sends the same ``kind``:
    an item is recorded as sent only after its email, so two requests side by
    side would both send it.
    """
    totals: dict[str, Any] = {
        "total_processed": 0,
        "successful": 0,
        "results": [],
        "errors": [],
    }
    with try_advisory_session_lock(f"bulk_email:{kind}") as acquired:
        if not acquired:
            raise JobAlreadyRunning(f"Another {kind} is still running.")
        deadline = time.monotonic() + SEND_BUDGET_SECONDS
        done = 0
        for group in groups:
            if done and time.monotonic() >= deadline:
                break
            outcome = send(group)
            totals["total_processed"] += outcome["total_processed"]
            totals["successful"] += outcome["successful"]
            totals["results"] += outcome["results"]
            # The offers report a failed item among their results.
            totals["errors"] += outcome.get("errors", [])
            done += 1
    return {
        **totals,
        "failed": totals["total_processed"] - totals["successful"],
        "remaining_ids": [item for group in groups[done:] for item in group],
    }


def one_by_one(ids: list[str]) -> list[list[str]]:
    """Each id once, as a group of its own."""
    return [[item] for item in dict.fromkeys(ids)]


def by_reseller(order_ids: list[str]) -> list[list[str]]:
    """The orders grouped by reseller, so that one reminder covers all of a
    reseller's invoices. Ids that name no order form a group of their own."""
    reseller_by_order = dict(
        Order.objects.filter(pk__in=order_ids).values_list("pk", "reseller_id")
    )
    groups: dict[str | None, list[str]] = {}
    for order_id in dict.fromkeys(order_ids):
        groups.setdefault(reseller_by_order.get(order_id), []).append(order_id)
    return list(groups.values())
