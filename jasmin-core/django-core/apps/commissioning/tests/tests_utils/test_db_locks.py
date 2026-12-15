"""Tests for tenant-local Postgres advisory locks (``core.db_locks``).

``pg_advisory_xact_lock`` is cluster-wide, so the key MUST be prefixed with the
tenant schema or two tenants block on each other. These lock the contract.
"""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest
from django.db import connection, transaction

from core.db_locks import acquire_advisory_xact_lock, try_advisory_session_lock


def test_advisory_lock_key_is_prefixed_with_schema():
    """The executed key is ``<schema>:<logical key>`` — drop the prefix and
    this fails, which is the whole point of the namespacing."""
    mock_conn = MagicMock()
    mock_conn.schema_name = "tenant_xyz"
    mock_cursor = mock_conn.cursor.return_value.__enter__.return_value

    with patch("core.db_locks.connection", mock_conn):
        acquire_advisory_xact_lock("member_number:sequence")

    mock_cursor.execute.assert_called_once_with(
        "SELECT pg_advisory_xact_lock(hashtext(%s))",
        ["tenant_xyz:member_number:sequence"],
    )


@pytest.mark.django_db
def test_real_lock_executes_within_transaction(tenant):
    """Smoke test against a real tenant connection: ``connection.schema_name``
    exists and the hashtext SQL is valid (no exception)."""
    with transaction.atomic():
        acquire_advisory_xact_lock("sec_be_6_smoke")


@pytest.mark.django_db
class TestSessionLock:
    @pytest.fixture
    def other_connection(self, tenant):
        """A second one: Postgres lets a connection take its own lock again."""
        other = connection.copy()
        other.set_schema(connection.schema_name)
        yield other
        other.close()

    def _is_free(self, other_connection, schema_name=None) -> bool:
        key = f"{schema_name or connection.schema_name}:a_send"
        with other_connection.cursor() as cursor:
            cursor.execute("SELECT pg_try_advisory_lock(hashtext(%s))", [key])
            (acquired,) = cursor.fetchone()
            if acquired:
                cursor.execute("SELECT pg_advisory_unlock(hashtext(%s))", [key])
        return acquired

    def test_it_is_held_for_the_block_in_this_tenant_only(self, other_connection):
        with try_advisory_session_lock("a_send") as acquired:
            assert acquired is True
            assert not self._is_free(other_connection)
            assert self._is_free(other_connection, schema_name="another_tenant")

        assert self._is_free(other_connection)

    def test_an_error_in_the_block_releases_it(self, other_connection):
        with pytest.raises(RuntimeError), try_advisory_session_lock("a_send"):
            raise RuntimeError

        assert self._is_free(other_connection)

    def test_it_is_refused_while_another_connection_holds_it(self, other_connection):
        with other_connection.cursor() as cursor:
            cursor.execute(
                "SELECT pg_advisory_lock(hashtext(%s))",
                [f"{connection.schema_name}:a_send"],
            )

        with try_advisory_session_lock("a_send") as acquired:
            assert acquired is False

        # Nor does the refused block release the other's lock.
        assert not self._is_free(connection)
