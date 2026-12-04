"""Removes four dead tenant settings from the model, keeping their columns.

Nothing reads ``allows_share_type_variation_change`` or
``max_share_type_variation_changes``: a running subscription's size can't be
changed. The tenant-wide Skonto (``early_payment_discount_percent`` /
``early_payment_discount_days``) was never configurable; a reseller's Skonto
is set on the reseller alone.

The columns stay in the database for now: a rollback to an earlier release
still selects and writes them, and a column dropped under that release would
break every settings query it makes. Only the model state forgets the fields
here.

The two subscription-change columns are ``NOT NULL`` with their default held
in Python alone, so an insert from this code, which leaves them out, needs a
database default; the migration gives each the value the old Python default
wrote (``false`` and ``1``). The Skonto columns are nullable and need none.
Dropping the columns is a later migration, once no kept release reads them
any more.

The reverse removes the database defaults and puts the fields back into the
state; both are safe, since the columns and their rows were never touched.
"""

from django.db import migrations

TABLE = "tenants_tenantsettings"


def _set_default(column: str, value: str) -> migrations.RunSQL:
    return migrations.RunSQL(
        sql=f"ALTER TABLE {TABLE} ALTER COLUMN {column} SET DEFAULT {value};",
        reverse_sql=f"ALTER TABLE {TABLE} ALTER COLUMN {column} DROP DEFAULT;",
    )


class Migration(migrations.Migration):

    dependencies = [
        ("tenants", "0027_tenantsettings_member_changes_deadline_days_before_delivery"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(model_name="tenantsettings", name=name)
                for name in (
                    "allows_share_type_variation_change",
                    "max_share_type_variation_changes",
                    "early_payment_discount_percent",
                    "early_payment_discount_days",
                )
            ],
            database_operations=[
                _set_default("allows_share_type_variation_change", "false"),
                _set_default("max_share_type_variation_changes", "1"),
            ],
        ),
    ]
