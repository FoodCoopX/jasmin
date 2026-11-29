from __future__ import annotations

from decimal import Decimal

from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import RangeBoundary, RangeOperators
from django.core.validators import MinValueValidator
from django.db import models

from .base import JasminModel
from .mixin import (
    InclusiveDateRange,
    TimeBoundMixin,
    time_bound_valid_range_constraint,
)


class ShareTypeVariationTargetWeight(JasminModel, TimeBoundMixin):
    """What a share of the size should weigh, in kg, from one week to another:
    the planning splits amounts across sizes by it and the weight statistics
    compare the weighed boxes of each week with it."""

    overlap_unique_fields = ("share_type_variation",)

    share_type_variation = models.ForeignKey(
        "ShareTypeVariation", on_delete=models.CASCADE
    )
    target_weight = models.DecimalField(
        max_digits=5, decimal_places=3, validators=[MinValueValidator(Decimal("0.001"))]
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["share_type_variation"],
                condition=models.Q(valid_until__isnull=True),
                name="sharetypevariationtargetweight_one_open_per_variation",
            ),
            time_bound_valid_range_constraint(
                "sharetypevariationtargetweight_valid_range"
            ),
            # The Python overlap check races two concurrent saves; Postgres
            # refuses the second one.
            ExclusionConstraint(
                name="sharetypevariationtargetweight_no_overlap",
                expressions=[
                    ("share_type_variation", RangeOperators.EQUAL),
                    (
                        InclusiveDateRange(
                            "valid_from",
                            "valid_until",
                            RangeBoundary(inclusive_lower=True, inclusive_upper=True),
                        ),
                        RangeOperators.OVERLAPS,
                    ),
                ],
            ),
        ]

    def __str__(self) -> str:
        return f"{self.share_type_variation} - {self.target_weight} kg"
