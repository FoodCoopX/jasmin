from __future__ import annotations

from django.db.models import CharField, F, Value
from django.db.models.functions import Coalesce, NullIf


def size_label_expression(variation_path: str) -> Coalesce:
    """The share size as people see it, as a query expression: the variation
    row's ``size_name``, else its size code — ``ShareTypeVariation.size_label``
    for an annotation.

    ``variation_path`` is the lookup path to the variation, e.g.
    ``"subscription__share_type_variation"``.
    """
    return Coalesce(
        NullIf(F(f"{variation_path}__size_name"), Value("")),
        F(f"{variation_path}__size"),
        output_field=CharField(),
    )
