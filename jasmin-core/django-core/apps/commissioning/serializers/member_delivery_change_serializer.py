from .shares_serializer import ShareDeliverySerializer


class ShareDeliveryMemberChangeSerializer(ShareDeliverySerializer):
    """What a member may change on one of their deliveries: the station day,
    the joker and the donation joker, and ``apply_to_future`` to move the
    following weeks to the new station day too. Every field is optional."""

    READ_ONLY_ON_UPDATE = ()

    class Meta(ShareDeliverySerializer.Meta):
        fields = [
            "delivery_station_day",
            "joker_taken",
            "donation_joker_taken",
            "apply_to_future",
        ]
        # A member picks another station day; leaving the delivery without one
        # is the office's call.
        extra_kwargs = {"delivery_station_day": {"allow_null": False}}
