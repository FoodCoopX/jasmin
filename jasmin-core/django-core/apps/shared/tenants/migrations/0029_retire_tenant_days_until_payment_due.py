"""Removes ``Tenant.days_until_payment_due`` from the model, keeping its column.

Nothing reads it: a reseller's invoices fall due after the reseller's own
payment terms, or the tenant setting ``payment_terms_reseller_in_days``.

The column stays in the database for now, as a rollback to an earlier release
still selects and writes it. It is ``NOT NULL`` with its default held in Python
alone, so an insert from this code, which leaves it out, needs a database
default: the value the old Python default wrote, 14. Dropping the column is a
later migration, once no kept release reads it any more.

The reverse removes the database default and puts the field back into the
state; both are safe, since the column and its rows were never touched.
"""

from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("tenants", "0028_retire_variation_change_and_skonto_settings"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name="tenant", name="days_until_payment_due"
                ),
            ],
            database_operations=[
                migrations.RunSQL(
                    sql=(
                        "ALTER TABLE tenants_tenant "
                        "ALTER COLUMN days_until_payment_due SET DEFAULT 14;"
                    ),
                    reverse_sql=(
                        "ALTER TABLE tenants_tenant "
                        "ALTER COLUMN days_until_payment_due DROP DEFAULT;"
                    ),
                ),
            ],
        ),
    ]
