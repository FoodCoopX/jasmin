"""OpenAPI parameter helpers for the staff app.

Built from ``STAFF_PARAM_CATALOGUE`` (single source of truth for each param's
type/range and description), mirroring ``apps/commissioning/schemas.py``.
"""

from __future__ import annotations

from apps.shared.openapi_params import catalogue_parameter

from .query_params import STAFF_PARAM_CATALOGUE


def catalogue_param(name, *, description=None, required=False, **overrides):
    """Build an OpenApiParameter from STAFF_PARAM_CATALOGUE[name] — single source
    of truth for the param's type/enum/default and description. ``overrides``
    win.

    Thin binding of the generic helper in :mod:`apps.shared.openapi_params` to
    the staff catalogue."""
    return catalogue_parameter(
        name,
        STAFF_PARAM_CATALOGUE,
        description=description,
        required=required,
        **overrides,
    )
