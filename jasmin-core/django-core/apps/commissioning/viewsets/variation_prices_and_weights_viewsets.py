"""The time-bound values of a share type size: its gross prices and its target
weights, each edited in a modal of the size table."""

from __future__ import annotations

from typing import Any

from django.db.models import F, QuerySet
from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.request import Request
from rest_framework.response import Response

from apps.authz.permissions import IsOffice, IsStaff, RolePermissionsMixin

from ..errors import ShareTypeVariationGrossPriceInUse
from ..models import (
    ShareTypeVariationGrossPrice,
    ShareTypeVariationTargetWeight,
    Subscription,
)
from ..schemas import catalogue_param
from ..serializers import (
    ShareTypeVariationGrossPriceSerializer,
    ShareTypeVariationTargetWeightSerializer,
)
from ..utils.query_params import validate_query_params
from .base_viewsets import CanBeDeletedDestroyMixin


class ShareTypeVariationGrossPriceViewSet(
    CanBeDeletedDestroyMixin, RolePermissionsMixin, viewsets.ModelViewSet
):
    read_permission = IsStaff
    write_permission = IsOffice
    serializer_class = ShareTypeVariationGrossPriceSerializer
    # DELETE enforces the serializer's ``can_be_deleted`` rule: no price of a
    # variation any member has subscribed to may be deleted.
    not_deletable_error = ShareTypeVariationGrossPriceInUse

    @extend_schema(parameters=[catalogue_param("share_type_variation")])
    def list(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        queryset = self.filter_queryset(self.get_queryset())
        # One query telling which of the listed variations already have a
        # subscription; the serializer reads it via context to mark those
        # variations' prices non-deletable without an N+1.
        variation_ids = list(
            queryset.values_list("share_type_variation_id", flat=True).distinct()
        )
        variation_ids_with_subscriptions = set(
            Subscription.objects.filter(
                share_type_variation_id__in=variation_ids
            ).values_list("share_type_variation_id", flat=True)
        )
        serializer = self.get_serializer(
            queryset,
            many=True,
            context={
                **self.get_serializer_context(),
                "variation_ids_with_subscriptions": variation_ids_with_subscriptions,
            },
        )
        return Response(serializer.data)

    def get_queryset(self) -> QuerySet[ShareTypeVariationGrossPrice]:
        queryset = ShareTypeVariationGrossPrice.objects.all()

        share_type_variation = validate_query_params(
            self.request, optional=["share_type_variation"]
        )["share_type_variation"]
        if share_type_variation is not None:
            queryset = queryset.filter(share_type_variation=share_type_variation)

        # Latest first — modals scroll through price history newest-on-top.
        # Tie-break on id so the order is stable when two rows share a date.
        return queryset.annotate(
            share_type_variation_size=F("share_type_variation__size")
        ).order_by("-valid_from", "-id")


class ShareTypeVariationTargetWeightViewSet(
    RolePermissionsMixin, viewsets.ModelViewSet
):
    """The target weights of the share type sizes, each valid for whole ISO
    weeks; the size modal edits a size's, the long-term planning lists a
    share option's."""

    read_permission = IsStaff
    write_permission = IsOffice
    serializer_class = ShareTypeVariationTargetWeightSerializer

    @extend_schema(
        parameters=[
            catalogue_param("share_type_variation"),
            catalogue_param("share_option"),
        ]
    )
    def list(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().list(request, *args, **kwargs)

    def get_queryset(self) -> QuerySet[ShareTypeVariationTargetWeight]:
        queryset = ShareTypeVariationTargetWeight.objects.all()
        params = validate_query_params(
            self.request, optional=["share_type_variation", "share_option"]
        )
        if params["share_type_variation"] is not None:
            queryset = queryset.filter(
                share_type_variation=params["share_type_variation"]
            )
        if params["share_option"] is not None:
            queryset = queryset.filter(
                share_type_variation__share_type__share_option=params["share_option"]
            )
        # Latest first, as the price modals list them; id keeps the order stable.
        return queryset.order_by("-valid_from", "-id")
