"""Lets a deleted user's reference on a finalized document become NULL.

``created_by`` and ``finalized_by`` are SET_NULL, and Django writes that as a
plain UPDATE when the user is deleted. The ``*_finalized_protect`` triggers
would refuse it on every finalized row, and with it the deletion.

This rebuilds the trigger functions of all ten protected tables with one
exception: the two user columns may become NULL. Filling them, changing them to
another person, or changing any other column in the same UPDATE stays refused.
The columns are deliberately not in ``allowed``, which mirrors the models'
``ALLOWED_FINALIZED_UPDATES`` and would let them be changed to anybody.

Everything else in the bodies is the state the earlier migrations left: the
documents' allowlists and one-way flags of 0002, and for the six content tables
0024's one-way bodies with the parent-move blocks. The trigger bindings from
0002 already point at these function names, so ``CREATE OR REPLACE FUNCTION``
swaps the bodies in place and no row is touched.

Self-contained (no imports from other migrations), and the builder to copy for
any later rebuild of these functions: it carries all three parts.
Reversible: the reverse restores the earlier bodies.
"""

from __future__ import annotations

from django.db import migrations

# table -> {allowed columns when finalized, one-way (cannot unfinalize), parent
# FK columns with the finalizable table each points at}. ``is_finalized`` itself
# is always implicitly allowed.
PROTECTED_TABLES: dict[str, dict] = {
    "commissioning_offer": {"allowed": ["amount"], "one_way": False, "parents": []},
    "commissioning_order": {"allowed": ["note"], "one_way": True, "parents": []},
    "commissioning_ordercontent": {
        "allowed": [],
        "one_way": True,
        "parents": [("order_id", "commissioning_order")],
    },
    "commissioning_crateordercontent": {
        "allowed": [],
        "one_way": True,
        "parents": [
            ("order_id", "commissioning_order"),
            ("order_content_id", "commissioning_ordercontent"),
        ],
    },
    "commissioning_cratedeliverynotecontent": {
        "allowed": [],
        "one_way": True,
        "parents": [("delivery_note_id", "commissioning_deliverynotereseller")],
    },
    "commissioning_cratecontentinvoicereseller": {
        "allowed": [],
        "one_way": True,
        "parents": [("invoice_id", "commissioning_invoicereseller")],
    },
    "commissioning_deliverynotecontent": {
        "allowed": [],
        "one_way": True,
        "parents": [("delivery_note_id", "commissioning_deliverynotereseller")],
    },
    "commissioning_invoiceresellercontent": {
        "allowed": [],
        "one_way": True,
        "parents": [("invoice_id", "commissioning_invoicereseller")],
    },
    "commissioning_deliverynotereseller": {
        "allowed": ["file", "has_been_sent_to_reseller_at"],
        "one_way": True,
        "parents": [],
    },
    "commissioning_invoicereseller": {
        "allowed": [
            "has_been_paid",
            "paid_at",
            "cancelled_by_invoice_id",
            "has_been_sent_to_reseller_at",
            "has_been_sent_to_accounting_at",
            "file",
            "xml_file",
            "note",
        ],
        "one_way": True,
        "parents": [],
    },
}

# Only orders, delivery notes and invoices have a ``created_by_id``. The loop in
# the function runs over the columns a row has, so naming it for every table is
# harmless.
USER_COLUMNS = ["created_by_id", "finalized_by_id"]


def _array_literal(columns: list[str]) -> str:
    quoted = ", ".join(f"'{column}'" for column in columns)
    return f"ARRAY[{quoted}]::text[]"


def _parent_move_block(table: str, column: str, parent_table: str) -> str:
    return f"""
        IF NEW.{column} IS DISTINCT FROM OLD.{column} THEN
            EXECUTE format(
                'SELECT EXISTS (SELECT 1 FROM %I.{parent_table} WHERE id IN ($1, $2) AND is_finalized)',
                TG_TABLE_SCHEMA
            )
            INTO parent_finalized
            USING OLD.{column}, NEW.{column};
            IF parent_finalized THEN
                RAISE EXCEPTION
                  'Cannot move row in {table} onto or off a finalized {parent_table} (column "{column}")'
                  USING ERRCODE = 'check_violation';
            END IF;
        END IF;
"""


def _function_sql(table: str, *, release_users: bool) -> str:
    spec = PROTECTED_TABLES[table]

    parent_move_declare = ""
    if spec["parents"]:
        parent_move_declare = "\n        parent_finalized boolean;"
    parent_move_blocks = "".join(
        _parent_move_block(table, column, parent_table)
        for column, parent_table in spec["parents"]
    )

    one_way_block = ""
    if spec["one_way"]:
        one_way_block = f"""
        IF OLD.is_finalized AND NOT NEW.is_finalized THEN
            RAISE EXCEPTION
              'Cannot unfinalize {table}: finalized documents of this type are legally immutable. To reverse, create a storno; to revise, issue a correction document.'
              USING ERRCODE = 'check_violation';
        END IF;
"""

    clearable_declare = ""
    clearable_block = ""
    if release_users:
        clearable_declare = (
            f"\n        clearable text[] := {_array_literal(USER_COLUMNS)};"
        )
        clearable_block = """
            CONTINUE WHEN changed_key = ANY(clearable)
                AND (new_json->>changed_key) IS NULL;
"""

    return f"""
    CREATE OR REPLACE FUNCTION {table}_finalized_protect() RETURNS trigger AS $$
    DECLARE
        changed_key text;
        old_json jsonb;
        new_json jsonb;
        allowed text[] := {_array_literal([*spec["allowed"], "is_finalized"])};{clearable_declare}{parent_move_declare}
    BEGIN
        IF TG_OP = 'DELETE' THEN
            IF OLD.is_finalized THEN
                RAISE EXCEPTION
                  'Cannot delete row in {table}: it has been finalized'
                  USING ERRCODE = 'check_violation';
            END IF;
            RETURN OLD;
        END IF;
{parent_move_blocks}
        IF NOT OLD.is_finalized THEN
            RETURN NEW;
        END IF;
{one_way_block}
        old_json := to_jsonb(OLD);
        new_json := to_jsonb(NEW);

        FOR changed_key IN
            SELECT key
            FROM jsonb_each(old_json)
            WHERE old_json->key IS DISTINCT FROM new_json->key
        LOOP{clearable_block}
            IF NOT (changed_key = ANY(allowed)) THEN
                RAISE EXCEPTION
                  'Cannot update column "%" on {table}: row has been finalized. Allowed columns: %',
                  changed_key, allowed
                  USING ERRCODE = 'check_violation';
            END IF;
        END LOOP;

        RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
    """


def _build(*, release_users: bool) -> str:
    return "\n".join(
        _function_sql(table, release_users=release_users) for table in PROTECTED_TABLES
    )


class Migration(migrations.Migration):
    dependencies = [
        ("commissioning", "0054_user_references_set_null"),
    ]

    operations = [
        migrations.RunSQL(
            sql=_build(release_users=True),
            reverse_sql=_build(release_users=False),
        ),
    ]
