"""Tenant-local Postgres advisory locks.

``pg_advisory_xact_lock`` is CLUSTER-wide, not schema-scoped. A raw key shared
across tenants — a member-number sequence, a document-number prefix, a
crate-totals scope — would make two tenants block on each other's lock despite
living in separate Postgres schemas. We prefix every key with the current
``connection.schema_name`` so locks stay tenant-local.

The prefix is not about correctness (every follow-up query is schema-scoped, so
the numbers stay right); it is about isolation and contention under
multi-tenant concurrency. Route ALL advisory locks through this helper so a new
lock site can't forget the prefix.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager

from core.tenant_db import connection


def acquire_advisory_xact_lock(key: str) -> None:
    """Take a transaction-scoped, tenant-local Postgres advisory lock.

    MUST be called inside a transaction (``transaction.atomic``); Postgres
    releases the lock automatically at transaction end — closing the cursor
    does NOT release it, so the short-lived cursor opened here is fine. The
    logical ``key`` is namespaced with the tenant schema and hashed to the
    bigint ``pg_advisory_xact_lock`` expects via ``hashtext``.
    """
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT pg_advisory_xact_lock(hashtext(%s))",
            [f"{connection.schema_name}:{key}"],
        )


@contextmanager
def try_advisory_session_lock(key: str) -> Iterator[bool]:
    """Hold a tenant-local Postgres advisory lock for the block, across the
    transactions in it; yields False, without waiting, while another connection
    holds it.

    Postgres drops the lock with the connection, so a killed worker leaves none
    behind. Run the block outside ``transaction.atomic``: after a database
    error in there the unlock would fail too, and the lock would last as long
    as the connection.
    """
    name = f"{connection.schema_name}:{key}"
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_try_advisory_lock(hashtext(%s))", [name])
        (acquired,) = cursor.fetchone()
    try:
        yield acquired
    finally:
        if acquired:
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_advisory_unlock(hashtext(%s))", [name])
