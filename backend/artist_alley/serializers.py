import json

from config.utils import clean_social_links
from rest_framework import serializers

from .models import (
    ARTIST_TAG_CHOICES,
    ArtistAlleySetting,
    ArtistEntry,
    ArtistFavorite,
    ArtistInfographic,
    ArtistPhoto,
    ArtistTemplate,
    ArtistTemplateInfographic,
    ArtistTemplatePhoto,
)

ALLOWED_SOCIAL_KEYS = {"instagram", "twitter", "tiktok", "bluesky", "website"}
ALLOWED_TAG_SET = set(ARTIST_TAG_CHOICES)


def _validate_artist_tags(value) -> list[str]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except Exception:
            value = [t.strip() for t in value.split(",") if t.strip()]
    if not isinstance(value, list):
        raise serializers.ValidationError("tags must be a list.")
    cleaned: list[str] = []
    seen: set[str] = set()
    for item in value:
        if isinstance(item, str):
            tag = item.strip()
            if tag in ALLOWED_TAG_SET and tag not in seen:
                seen.add(tag)
                cleaned.append(tag)
    return cleaned


class ArtistPhotoSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    image_thumb = serializers.SerializerMethodField()

    class Meta:
        model = ArtistPhoto
        fields = [
            "id",
            "artist",
            "image",
            "image_thumb",
            "caption",
            "order",
            "created_at",
        ]
        read_only_fields = fields

    def get_image(self, obj: ArtistPhoto) -> str:
        return obj.image.url if obj.image else ""

    def get_image_thumb(self, obj: ArtistPhoto) -> str:
        if obj.image:
            try:
                return obj.image_thumb.url
            except Exception:
                return obj.image.url
        return ""


class ArtistEntryListSerializer(serializers.ModelSerializer):
    convention_slug = serializers.CharField(source="convention.slug", read_only=True)
    convention_name = serializers.CharField(source="convention.name", read_only=True)
    cover_image = serializers.SerializerMethodField()
    cover_image_thumb = serializers.SerializerMethodField()
    infographic_image = serializers.SerializerMethodField()
    infographic_image_thumb = serializers.SerializerMethodField()
    cover_photo_url = serializers.SerializerMethodField()
    cover_thumb_url = serializers.SerializerMethodField()
    preview_photos = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    is_favorited = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()

    class Meta:
        model = ArtistEntry
        fields = [
            "id",
            "slug",
            "convention",
            "convention_slug",
            "convention_name",
            "name",
            "table_number",
            "location",
            "description",
            "tags",
            "social_links",
            "cover_image",
            "cover_image_thumb",
            "cover_layout",
            "infographic_image",
            "infographic_image_thumb",
            "cover_photo",
            "cover_photo_url",
            "cover_thumb_url",
            "preview_photos",
            "photos_count",
            "favorites_count",
            "is_favorited",
            "is_owner",
            "unmount_comments",
            "unmount_entry",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_cover_image(self, obj: ArtistEntry) -> str | None:
        return obj.cover_image.url if obj.cover_image else None

    def get_cover_image_thumb(self, obj: ArtistEntry) -> str | None:
        if obj.cover_image:
            try:
                return obj.cover_image_thumb.url
            except Exception:
                return obj.cover_image.url
        return None

    def get_infographic_image(self, obj: ArtistEntry) -> str | None:
        return obj.infographic_image.url if obj.infographic_image else None

    def get_infographic_image_thumb(self, obj: ArtistEntry) -> str | None:
        if obj.infographic_image:
            try:
                return obj.infographic_image_thumb.url
            except Exception:
                return obj.infographic_image.url
        return None

    def get_cover_photo_url(self, obj: ArtistEntry) -> str | None:
        if obj.cover_image:
            return obj.cover_image.url
        if obj.cover_photo and obj.cover_photo.image:
            return obj.cover_photo.image.url
        first = obj.photos.first()
        return first.image.url if first and first.image else None

    def get_cover_thumb_url(self, obj: ArtistEntry) -> str | None:
        if obj.cover_image:
            try:
                return obj.cover_image_thumb.url
            except Exception:
                return obj.cover_image.url
        target = obj.cover_photo or obj.photos.first()
        if target and target.image:
            try:
                return target.image_thumb.url
            except Exception:
                return target.image.url
        return None

    def get_preview_photos(self, obj: ArtistEntry) -> list[str]:
        if obj.cover_image:
            try:
                return [obj.cover_image_thumb.url]
            except Exception:
                return [obj.cover_image.url]
        photos = list(obj.photos.all())
        if obj.cover_photo_id:
            photos.sort(key=lambda p: (0 if p.id == obj.cover_photo_id else 1, p.order, p.id))
        previews: list[str] = []
        for p in photos[:4]:
            if p.image:
                try:
                    previews.append(p.image_thumb.url)
                except Exception:
                    previews.append(p.image.url)
        return previews

    def get_created_by_name(self, obj: ArtistEntry) -> str | None:
        if not obj.created_by:
            return None
        return getattr(obj.created_by, "display_name", None) or obj.created_by.username

    def get_is_favorited(self, obj: ArtistEntry) -> bool:
        request = self.context.get("request")
        user = request.user if request else None
        if not user or not user.is_authenticated:
            return False
        fav_set = self.context.get("favorite_artists_set")
        if fav_set is not None:
            return obj.id in fav_set
        return ArtistFavorite.objects.filter(user=user, artist=obj).exists()

    def get_is_owner(self, obj: ArtistEntry) -> bool:
        request = self.context.get("request")
        user = request.user if request else None
        if not user or not user.is_authenticated:
            return False
        return bool(obj.created_by_id == user.id)


class ArtistInfographicSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    image_thumb = serializers.SerializerMethodField()

    class Meta:
        model = ArtistInfographic
        fields = ["id", "artist", "image", "image_thumb", "order", "created_at"]
        read_only_fields = fields

    def get_image(self, obj: ArtistInfographic) -> str:
        return obj.image.url if obj.image else ""

    def get_image_thumb(self, obj: ArtistInfographic) -> str:
        if obj.image:
            try:
                return obj.image_thumb.url
            except Exception:
                return obj.image.url
        return ""


class ArtistEntryDetailSerializer(ArtistEntryListSerializer):
    photos = serializers.SerializerMethodField()
    infographics = serializers.SerializerMethodField()

    class Meta(ArtistEntryListSerializer.Meta):
        fields = ArtistEntryListSerializer.Meta.fields + ["photos", "infographics"]

    def get_photos(self, obj: ArtistEntry):
        photos_qs = obj.photos.all().order_by("order", "created_at")
        return ArtistPhotoSerializer(photos_qs, many=True, context=self.context).data

    def get_infographics(self, obj: ArtistEntry):
        qs = obj.infographics.all().order_by("order", "created_at")
        return ArtistInfographicSerializer(qs, many=True, context=self.context).data


class ArtistEntryCreateUpdateSerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=120, required=True, allow_blank=False)
    table_number = serializers.CharField(max_length=40, required=False, allow_blank=True, default="")
    location = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    description = serializers.CharField(required=False, allow_blank=True, default="")
    tags = serializers.JSONField(required=False, default=list)
    social_links = serializers.JSONField(required=False, default=dict)
    cover_image = serializers.ImageField(required=False, allow_null=True)
    clear_cover_image = serializers.BooleanField(write_only=True, required=False, default=False)
    infographic_image = serializers.ImageField(required=False, allow_null=True)
    clear_infographic_image = serializers.BooleanField(write_only=True, required=False, default=False)
    cover_photo = serializers.PrimaryKeyRelatedField(
        queryset=ArtistPhoto.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = ArtistEntry
        fields = [
            "id",
            "slug",
            "name",
            "table_number",
            "location",
            "description",
            "tags",
            "social_links",
            "cover_image",
            "cover_layout",
            "clear_cover_image",
            "infographic_image",
            "clear_infographic_image",
            "cover_photo",
            "unmount_comments",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "created_at", "updated_at"]

    def create(self, validated_data):
        validated_data.pop("clear_cover_image", None)
        validated_data.pop("clear_infographic_image", None)
        cover_image = validated_data.pop("cover_image", None)
        infographic_image = validated_data.pop("infographic_image", None)
        instance = super().create(validated_data)
        update_fields = []
        if cover_image is not None:
            instance.cover_image = cover_image
            update_fields.append("cover_image")
        if infographic_image is not None:
            instance.infographic_image = infographic_image
            update_fields.append("infographic_image")
        if update_fields:
            instance.save(update_fields=update_fields)
        return instance

    def update(self, instance: ArtistEntry, validated_data):
        if validated_data.pop("clear_cover_image", False):
            instance.cover_image = None
        if validated_data.pop("clear_infographic_image", False):
            instance.infographic_image = None
        return super().update(instance, validated_data)

    def validate_tags(self, value):
        return _validate_artist_tags(value)

    def validate_social_links(self, value):
        return clean_social_links(value, drop_empty=True)


class ArtistAlleySettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArtistAlleySetting
        fields = ["unmount_all_artist_alley", "updated_at"]


class ArtistTemplatePhotoSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    image_thumb = serializers.SerializerMethodField()

    class Meta:
        model = ArtistTemplatePhoto
        fields = ["id", "template", "image", "image_thumb", "caption", "order", "created_at"]
        read_only_fields = fields

    def get_image(self, obj: ArtistTemplatePhoto) -> str:
        return obj.image.url if obj.image else ""

    def get_image_thumb(self, obj: ArtistTemplatePhoto) -> str:
        if obj.image:
            try:
                return obj.image_thumb.url
            except Exception:
                return obj.image.url
        return ""


class ArtistTemplateInfographicSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()
    image_thumb = serializers.SerializerMethodField()

    class Meta:
        model = ArtistTemplateInfographic
        fields = ["id", "template", "image", "image_thumb", "order", "created_at"]
        read_only_fields = fields

    def get_image(self, obj: ArtistTemplateInfographic) -> str:
        return obj.image.url if obj.image else ""

    def get_image_thumb(self, obj: ArtistTemplateInfographic) -> str:
        if obj.image:
            try:
                return obj.image_thumb.url
            except Exception:
                return obj.image.url
        return ""


class ArtistTemplateSerializer(serializers.ModelSerializer):
    cover_image = serializers.SerializerMethodField()
    cover_image_thumb = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    infographics = serializers.SerializerMethodField()
    photos_count = serializers.SerializerMethodField()
    infographics_count = serializers.SerializerMethodField()

    class Meta:
        model = ArtistTemplate
        fields = [
            "id",
            "template_name",
            "name",
            "description",
            "tags",
            "social_links",
            "cover_image",
            "cover_image_thumb",
            "cover_layout",
            "photos",
            "infographics",
            "photos_count",
            "infographics_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_cover_image(self, obj: ArtistTemplate) -> str | None:
        return obj.cover_image.url if obj.cover_image else None

    def get_cover_image_thumb(self, obj: ArtistTemplate) -> str | None:
        if obj.cover_image:
            try:
                return obj.cover_image_thumb.url
            except Exception:
                return obj.cover_image.url
        return None

    def get_photos(self, obj: ArtistTemplate):
        qs = obj.photos.all().order_by("order", "id")
        return ArtistTemplatePhotoSerializer(qs, many=True, context=self.context).data

    def get_infographics(self, obj: ArtistTemplate):
        qs = obj.infographics.all().order_by("order", "id")
        return ArtistTemplateInfographicSerializer(qs, many=True, context=self.context).data

    def get_photos_count(self, obj: ArtistTemplate) -> int:
        return obj.photos.count()

    def get_infographics_count(self, obj: ArtistTemplate) -> int:
        return obj.infographics.count()


class ArtistTemplateCreateUpdateSerializer(serializers.ModelSerializer):
    template_name = serializers.CharField(max_length=80, required=True, allow_blank=False)
    name = serializers.CharField(max_length=120, required=True, allow_blank=False)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    tags = serializers.JSONField(required=False, default=list)
    social_links = serializers.JSONField(required=False, default=dict)
    cover_image = serializers.ImageField(required=False, allow_null=True)
    clear_cover_image = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = ArtistTemplate
        fields = [
            "id",
            "template_name",
            "name",
            "description",
            "tags",
            "social_links",
            "cover_image",
            "cover_layout",
            "clear_cover_image",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def create(self, validated_data):
        validated_data.pop("clear_cover_image", None)
        cover_image = validated_data.pop("cover_image", None)
        instance = super().create(validated_data)
        if cover_image is not None:
            instance.cover_image = cover_image
            instance.save(update_fields=["cover_image"])
        return instance

    def update(self, instance: ArtistTemplate, validated_data):
        if validated_data.pop("clear_cover_image", False):
            instance.cover_image = None
        return super().update(instance, validated_data)

    def validate_tags(self, value):
        return _validate_artist_tags(value)

    def validate_social_links(self, value):
        return clean_social_links(value, drop_empty=True)
