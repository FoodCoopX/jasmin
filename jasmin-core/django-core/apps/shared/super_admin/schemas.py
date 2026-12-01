"""OpenAPI parameter helpers for the super-admin endpoints, the support-ticket
ones included.

Built from the super-admin ``PARAM_CATALOGUE`` (single source of truth for each
param's type/range and description), mirroring ``apps/commissioning/schemas.py``.
"""

from __future__ import annotations

from apps.shared.openapi_params import catalogue_parameter

from .query_params import PARAM_CATALOGUE


def catalogue_param(name, *, description=None, required=False, **overrides):
    """Build an OpenApiParameter from PARAM_CATALOGUE[name]. ``overrides``
    win.

    Thin binding of the generic helper in :mod:`apps.shared.openapi_params` to
    the super-admin catalogue."""
    return catalogue_parameter(
        name,
        PARAM_CATALOGUE,
        description=description,
        required=required,
        **overrides,
    )
