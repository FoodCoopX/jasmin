"""Response serializers of a delivery station's pickup list over several
weeks."""

from rest_framework import serializers

from ..services.station_pickup_weeks_service import PickupWeekStatus
from .box_matrix_columns_serializer import PackingBoxesMatrixColumnSerializer


class StationPickupWeekSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    delivery_week = serializers.IntegerField()


class StationPickupMemberWeekSerializer(serializers.Serializer):
    """What a member does with their boxes in one of the weeks."""

    status = serializers.ChoiceField(
        choices=PickupWeekStatus.choices,
        help_text=(
            "``collects`` a box, skips it with a ``joker`` or donates it with a "
            "``donation_joker``; ``none`` without a box at the station that week."
        ),
    )
    boxes = serializers.DictField(
        child=serializers.IntegerField(),
        help_text="The member's boxes that week, by their combination column's key.",
    )


class StationPickupMemberSerializer(serializers.Serializer):
    id = serializers.CharField()
    name = serializers.CharField(allow_blank=True)
    weeks = StationPickupMemberWeekSerializer(
        many=True, help_text="One entry per week, in the order of ``weeks``."
    )


class StationPickupWeeksSerializer(serializers.Serializer):
    """The members of a delivery station over several weeks, by their pickup
    name. The columns are the box combinations met over all the weeks."""

    weeks = StationPickupWeekSerializer(many=True)
    columns = PackingBoxesMatrixColumnSerializer(many=True)
    rows = StationPickupMemberSerializer(many=True)
