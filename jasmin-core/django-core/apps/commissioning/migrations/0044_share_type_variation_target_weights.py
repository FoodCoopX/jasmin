"""Holds a share type size's target weight in ``ShareTypeVariationTargetWeight``,
for whole ISO weeks at a time, and removes ``ShareTypeVariation.average_weight``
from the model, keeping its column.

The column stays in the database for now: a rollback to an earlier release
still selects it, and a column dropped under that release would break every
query that loads a size. It is nullable, so an insert from this code, which
leaves it out, needs no default. No value moves over, as production holds no
target weights yet. Dropping the column is a later migration, once no kept
release reads it any more.

After a rollback to the release before, deleting a size that has a target
weight fails: Django cascades the delete in Python, so the new table's foreign
key carries no ON DELETE, and that release doesn't know the table.
"""

from decimal import Decimal

import apps.commissioning.models.base
import apps.commissioning.models.mixin
import django.contrib.postgres.constraints
import django.contrib.postgres.fields.ranges
import django.core.validators
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("commissioning", "0043_sharearticle_default_packing_station_first"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RemoveField(
                    model_name="sharetypevariation",
                    name="average_weight",
                ),
            ],
            database_operations=[],
        ),
        migrations.CreateModel(
            name="ShareTypeVariationTargetWeight",
            fields=[
                (
                    "id",
                    models.CharField(
                        default=apps.commissioning.models.base.generate_jasmin_id,
                        editable=False,
                        max_length=12,
                        primary_key=True,
                        serialize=False,
                        unique=True,
                        verbose_name="ID",
                    ),
                ),
                ("valid_from", models.DateField()),
                ("valid_until", models.DateField(blank=True, null=True)),
                (
                    "target_weight",
                    models.DecimalField(
                        decimal_places=3,
                        max_digits=5,
                        validators=[
                            django.core.validators.MinValueValidator(Decimal("0.001"))
                        ],
                    ),
                ),
                (
                    "share_type_variation",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        to="commissioning.sharetypevariation",
                    ),
                ),
            ],
            options={
                "constraints": [
                    models.UniqueConstraint(
                        condition=models.Q(("valid_until__isnull", True)),
                        fields=("share_type_variation",),
                        name="sharetypevariationtargetweight_one_open_per_variation",
                    ),
                    models.CheckConstraint(
                        condition=models.Q(
                            ("valid_until__isnull", True),
                            ("valid_until__gte", models.F("valid_from")),
                            _connector="OR",
                        ),
                        name="sharetypevariationtargetweight_valid_range",
                    ),
                    django.contrib.postgres.constraints.ExclusionConstraint(
                        expressions=[
                            ("share_type_variation", "="),
                            (
                                apps.commissioning.models.mixin.InclusiveDateRange(
                                    "valid_from",
                                    "valid_until",
                                    django.contrib.postgres.fields.ranges.RangeBoundary(
                                        inclusive_lower=True, inclusive_upper=True
                                    ),
                                ),
                                "&&",
                            ),
                        ],
                        name="sharetypevariationtargetweight_no_overlap",
                    ),
                ],
            },
        ),
    ]
