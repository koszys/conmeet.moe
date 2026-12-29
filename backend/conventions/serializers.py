from rest_framework import serializers

from config.validators import validate_uploaded_image
from .models import Convention, ConventionMap, ConventionMapPin, ConventionRequest


class ConventionMapPinSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConventionMapPin
        fields = [
            "id",
            "label",
            "x_percent",
            "y_percent",
            "pin_type",
            "target_id",
        ]

    def validate_x_percent(self, value: float) -> float:
        if not 0.0 <= value <= 100.0:
            raise serializers.ValidationError("x_percent must be between 0 and 100.")
        return value

    def validate_y_percent(self, value: float) -> float:
        if not 0.0 <= value <= 100.0:
            raise serializers.ValidationError("y_percent must be between 0 and 100.")
        return value


class ConventionMapPinUpsertSerializer(serializers.Serializer):
    map_id = serializers.IntegerField()
    pin_type = serializers.ChoiceField(
        choices=[
            ConventionMapPin.PIN_TYPE_ARTIST,
            ConventionMapPin.PIN_TYPE_MEETUP,
            ConventionMapPin.PIN_TYPE_FREEBIE,
        ]
    )
    target_id = serializers.IntegerField()
    label = serializers.CharField(max_length=80)
    x_percent = serializers.FloatField(min_value=0.0, max_value=100.0)
    y_percent = serializers.FloatField(min_value=0.0, max_value=100.0)


class ConventionMapSerializer(serializers.ModelSerializer):
    pins = ConventionMapPinSerializer(many=True, read_only=True)

    class Meta:
        model = ConventionMap
        fields = [
            "id",
            "title",
            "image",
            "source_url",
            "attribution",
            "sort_order",
            "pins",
        ]


class ConventionListSerializer(serializers.ModelSerializer):
    banner_thumb = serializers.SerializerMethodField()

    class Meta:
        model = Convention
        fields = [
            "id",
            "name",
            "slug",
            "venue_name",
            "city",
            "country",
            "starts_at",
            "ends_at",
            "website_url",
            "map_url",
            "banner",
            "banner_thumb",
            "is_featured",
            "featured_priority",
            "unmount_freebies",
            "unmount_artist_alley",
        ]

    def get_banner_thumb(self, obj: Convention) -> str | None:
        if obj.banner:
            return obj.banner_thumb.url
        return None


class ConventionDetailSerializer(ConventionListSerializer):
    description = serializers.SerializerMethodField()
    maps = ConventionMapSerializer(many=True, read_only=True)

    class Meta(ConventionListSerializer.Meta):
        fields = ConventionListSerializer.Meta.fields + ["description", "maps"]

    def get_description(self, obj: Convention) -> str:
        value = obj.description
        if not value:
            return ""
        return value.html


class ConventionRequestCreateSerializer(serializers.ModelSerializer):
    website_url = serializers.URLField(required=True, allow_blank=False)
    map_url = serializers.URLField(required=True, allow_blank=False)
    venue_name = serializers.CharField(required=True, allow_blank=False, max_length=255)
    city = serializers.CharField(required=True, allow_blank=False, max_length=120)
    country = serializers.CharField(required=True, allow_blank=False, max_length=120)

    class Meta:
        model = ConventionRequest
        fields = [
            "id",
            "name",
            "venue_name",
            "city",
            "country",
            "starts_at",
            "ends_at",
            "website_url",
            "map_url",
            "banner",
            "notes",
            "contact_email",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]

    def validate_banner(self, value):
        return validate_uploaded_image(value)

    def validate(self, attrs):
        starts_at = attrs.get("starts_at")
        ends_at = attrs.get("ends_at")
        if starts_at and ends_at and ends_at < starts_at:
            raise serializers.ValidationError({"ends_at": "End date cannot be before start date."})
        return attrs
