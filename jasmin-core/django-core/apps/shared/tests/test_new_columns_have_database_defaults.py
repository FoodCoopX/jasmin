"""Guard: a migration adds a NOT NULL column only with a database default.

``default=`` lives in Python: Django fills the existing rows with it and then
drops it from the column again. The release before the migration doesn't know
the column, so once ``scripts/rollback.sh`` switches back to it, every INSERT it
makes into that table fails on the NOT NULL constraint. ``db_default=`` stays on
the column, where the earlier code's INSERTs pick it up; ``null=True`` works as
well. A column added to a table created in the same migration is exempt, as the
earlier release doesn't know that table either.

Only migrations numbered above their app's ``CHECKED_AFTER`` entry are held to
this; the ones up to it have shipped and can't change, and every release
``rollback.sh`` can switch to already has their columns. An app without an
entry is checked in full.

An ``AlterField`` that makes a column NOT NULL is left out: the earlier release
knows that column and names it in its INSERTs, so a database default never
applies, and whether it ever writes NULL there depends on its data, not on the
migration.
"""

import re

from django.apps import apps
from django.db import migrations, models
from django.db.migrations.loader import MigrationLoader

# The highest migration number of each app when this guard came in.
CHECKED_AFTER = {
    "accounts": 8,
    "commissioning": 51,
    "cultivation": 7,
    "economics": 1,
    "gdpr": 5,
    "notifications": 3,
    "payments": 2,
    "staff": 7,
    "super_admin": 8,
    "support": 2,
    "tenants": 33,
}


def _database_operations(operations):
    for operation in operations:
        if isinstance(operation, migrations.SeparateDatabaseAndState):
            yield from _database_operations(operation.database_operations)
        else:
            yield operation


def _columns_without_database_default(migration) -> list[str]:
    created_models = set()
    columns = []
    for operation in _database_operations(migration.operations):
        if isinstance(operation, migrations.CreateModel):
            created_models.add(operation.name_lower)
        elif (
            isinstance(operation, migrations.AddField)
            and operation.model_name_lower not in created_models
            and not operation.field.many_to_many
            and not operation.field.generated
            and not operation.field.null
            and operation.field.db_default is models.NOT_PROVIDED
        ):
            columns.append(f"{operation.model_name_lower}.{operation.name}")
    return columns


def _is_checked(app_label: str, name: str) -> bool:
    number = re.match(r"\d+", name)
    cutoff = CHECKED_AFTER.get(app_label)
    return cutoff is None or number is None or int(number.group()) > cutoff


def _project_app_labels() -> set[str]:
    return {
        config.label
        for config in apps.get_app_configs()
        if config.name.startswith("apps.")
    }


def test_new_not_null_columns_have_a_database_default():
    project_apps = _project_app_labels()
    loader = MigrationLoader(None, ignore_no_migrations=True)
    offenders = [
        f"{app_label}.{name}: {column}"
        for (app_label, name), migration in sorted(loader.disk_migrations.items())
        if app_label in project_apps and _is_checked(app_label, name)
        for column in _columns_without_database_default(migration)
    ]
    assert not offenders, (
        "These migrations add a NOT NULL column without a database default, so "
        "the release before them can't insert into its table after a rollback:\n  "
        + "\n  ".join(offenders)
        + "\nGive the field a db_default= matching its default= (or null=True)."
    )


def test_every_cutoff_names_a_project_app():
    assert set(CHECKED_AFTER) <= _project_app_labels()


def test_detects_a_column_that_keeps_its_default_in_python_only():
    migration = migrations.Migration("0099_example", "example")
    migration.operations = [
        migrations.AddField(
            "thing", "python_default", models.BooleanField(default=False)
        ),
        migrations.AddField(
            "thing",
            "database_default",
            models.BooleanField(default=False, db_default=False),
        ),
        migrations.AddField("thing", "nullable", models.TextField(null=True)),
        migrations.CreateModel("NewThing", fields=[]),
        migrations.AddField("newthing", "flag", models.BooleanField(default=False)),
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.AddField("thing", "hidden", models.IntegerField(default=0))
            ]
        ),
    ]
    assert _columns_without_database_default(migration) == [
        "thing.python_default",
        "thing.hidden",
    ]
