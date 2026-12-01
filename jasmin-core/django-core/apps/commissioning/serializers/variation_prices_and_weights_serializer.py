"""The time-bound values of a share type size: its gross prices and its target
weights."""

from rest_framework import serializers

from ..models import (
    ShareTypeVariationGrossPrice,
    ShareTypeVariationTargetWeight,
    Subscription,
)
from .serializers_mixin import DeletableMixin


class ShareTypeVariationGrossPriceSerializer(
    DeletableMixin, serializers.ModelSerializer
):
    share_type_variation_size = serializers.CharField(read_only=True)

    class Meta:
        model = ShareTypeVariationGrossPrice
        fields = "__all__"

    def get_can_be_deleted(self, obj: ShareTypeVariationGrossPrice) -> bool:
        # Base reverse-relation deletability (DeletableMixin) first.
        if not super().get_can_be_deleted(obj):
            return False
        # A price whose variation any member has subscribed to must not be
        # deletable: the subscription references the variation (not this price
        # row), so the PROTECT FK doesn't cover it, but the price is part of
        # that variation's billable history. The list endpoint precomputes the
        # set in one query (via context); retrieve falls back to one exists().
        variation_ids = self.context.get("variation_ids_with_subscriptions")
        if variation_ids is not None:
            return obj.share_type_variation_id not in variation_ids
        return not Subscription.objects.filter(
            share_type_variation_id=obj.share_type_variation_id
        ).exists()


class ShareTypeVariationTargetWeightSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShareTypeVariationTargetWeight
        fields = "__all__"
