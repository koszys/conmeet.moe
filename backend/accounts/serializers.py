from allauth.socialaccount.models import SocialAccount
from config.utils import clean_social_links
from django.contrib.contenttypes.models import ContentType
from rest_framework import serializers

from .models import ContactMessage, Report, User

RESERVED_USERNAMES = {
    "admin",
    "administrator",
    "system",
    "anonymous",
    "settings",
    "api",
}


def mask_email(email: str) -> str:
    if not email or "@" not in email:
        return email
    local, domain = email.split("@", 1)
    if not local:
        return email
    if len(local) == 1:
        return f"•@{domain}"
    visible_count = 1 if len(local) == 2 else 2
    mask_len = min(max(len(local) - visible_count, 3), 5)
    return f"{local[:visible_count]}{'•' * mask_len}@{domain}"


class UserSerializer(serializers.ModelSerializer):
    email = serializers.SerializerMethodField()
    providers = serializers.SerializerMethodField()
    provider_emails = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    has_custom_avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "display_name",
            "avatar_url",
            "has_custom_avatar",
            "social_links",
            "role",
            "date_joined",
            "last_login",
            "providers",
            "provider_emails",
        ]
        read_only_fields = fields

    def get_email(self, obj: User) -> str:
        return mask_email(obj.email or "")

    def get_providers(self, obj: User) -> list[str]:
        return sorted(account.provider for account in obj.socialaccount_set.all())

    def get_provider_emails(self, obj: User) -> dict[str, str]:
        emails: dict[str, str] = {}
        for account in obj.socialaccount_set.all():
            email = (account.extra_data or {}).get("email")
            if isinstance(email, str) and email:
                emails[account.provider] = mask_email(email)
        return emails

    def get_avatar_url(self, obj: User) -> str:
        return obj.effective_avatar_url

    def get_has_custom_avatar(self, obj: User) -> bool:
        return bool(obj.avatar)


class UserUpdateSerializer(serializers.ModelSerializer):
    username = serializers.CharField(
        max_length=20,
        min_length=1,
        validators=[User.username_validator],
        required=False,
    )
    display_name = serializers.CharField(
        max_length=20,
        required=False,
        allow_blank=True,
    )
    avatar = serializers.ImageField(
        required=False,
        allow_null=True,
    )
    remove_avatar = serializers.BooleanField(
        required=False,
        default=False,
    )
    social_links = serializers.JSONField(required=False)

    class Meta:
        model = User
        fields = [
            "username",
            "display_name",
            "avatar",
            "remove_avatar",
            "social_links",
        ]

    def validate_social_links(self, value):
        return clean_social_links(value)

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Username cannot be blank.")
        if len(cleaned) > 20:
            raise serializers.ValidationError("Username cannot exceed 20 characters.")
        if cleaned.lower() in RESERVED_USERNAMES:
            raise serializers.ValidationError(f"'{cleaned}' is a reserved username.")

        user = self.instance
        existing = User.objects.filter(username__iexact=cleaned)
        if user:
            existing = existing.exclude(pk=user.pk)
        if existing.exists():
            raise serializers.ValidationError("A user with that username already exists.")
        return cleaned

    def validate_avatar(self, value):
        if value:
            max_size = 5 * 1024 * 1024
            if value.size > max_size:
                raise serializers.ValidationError("Image file size must not exceed 5MB.")
            content_type = getattr(value, "content_type", "")
            if content_type == "image/gif":
                raise serializers.ValidationError("GIF format is not supported for avatars.")
            allowed_types = {"image/jpeg", "image/png", "image/webp"}
            if content_type and content_type not in allowed_types:
                raise serializers.ValidationError("Unsupported image format. Allowed: PNG, JPG, WEBP.")
        return value

    def update(self, instance: User, validated_data: dict) -> User:
        remove_avatar = validated_data.pop("remove_avatar", False)
        if remove_avatar:
            instance.avatar = None
        elif "avatar" in validated_data:
            instance.avatar = validated_data.pop("avatar")

        if "username" in validated_data:
            instance.username = validated_data["username"]

        if "display_name" in validated_data:
            instance.display_name = validated_data["display_name"]

        if "social_links" in validated_data:
            instance.social_links = validated_data["social_links"]

        instance.save()
        return instance


class PublicUserProfileSerializer(serializers.ModelSerializer):
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "display_name",
            "avatar_url",
            "social_links",
            "role",
        ]
        read_only_fields = fields

    def get_avatar_url(self, obj: User) -> str:
        return obj.effective_avatar_url


class ReportCreateSerializer(serializers.Serializer):
    TARGET_TYPES = ("user", "meetup", "comment", "album", "artist", "freebie")

    reported_user_id = serializers.IntegerField(required=False, allow_null=True)
    target_type = serializers.ChoiceField(
        choices=TARGET_TYPES, required=False, default="user"
    )
    target_id = serializers.IntegerField(required=False, allow_null=True)
    reason = serializers.ChoiceField(choices=Report.REASON_CHOICES)
    details = serializers.CharField(
        max_length=1000, required=False, allow_blank=True, default=""
    )

    def validate(self, attrs: dict) -> dict:
        request = self.context["request"]
        target_type = attrs.get("target_type") or "user"
        target_id = attrs.get("target_id")
        reported_user_id = attrs.get("reported_user_id")

        target_obj = None
        reported_user = None

        if target_type != "user" and target_id is not None:
            if target_type == "comment":
                from comments.models import Comment

                target_obj = Comment.objects.select_related("author").filter(pk=target_id).first()
                reported_user = target_obj.author if target_obj else None
            elif target_type == "meetup":
                from meetups.models import Meetup

                target_obj = (
                    Meetup.objects.select_related("created_by").filter(pk=target_id).first()
                )
                reported_user = target_obj.created_by if target_obj else None
            elif target_type == "album":
                from meetups.models import MeetupAlbum

                target_obj = (
                    MeetupAlbum.objects.select_related("created_by").filter(pk=target_id).first()
                )
                reported_user = target_obj.created_by if target_obj else None
            elif target_type == "artist":
                from artist_alley.models import ArtistEntry

                target_obj = (
                    ArtistEntry.objects.select_related("created_by").filter(pk=target_id).first()
                )
                reported_user = target_obj.created_by if target_obj else None
            elif target_type == "freebie":
                from freebies.models import Freebie

                target_obj = (
                    Freebie.objects.select_related("created_by").filter(pk=target_id).first()
                )
                reported_user = target_obj.created_by if target_obj else None

            if target_obj is None:
                raise serializers.ValidationError("The reported item could not be found.")

        if reported_user is None and reported_user_id is not None:
            reported_user = User.objects.filter(pk=reported_user_id).first()

        if reported_user is None:
            raise serializers.ValidationError("Reported user could not be found.")

        if reported_user.pk == request.user.pk:
            raise serializers.ValidationError("You cannot report yourself.")

        content_type = (
            ContentType.objects.get_for_model(target_obj) if target_obj is not None else None
        )
        duplicate_qs = Report.objects.filter(
            reporter=request.user,
            reported_user=reported_user,
            status=Report.STATUS_PENDING,
        )
        if content_type is not None and target_obj is not None:
            duplicate_qs = duplicate_qs.filter(
                content_type=content_type, object_id=target_obj.pk
            )
        else:
            duplicate_qs = duplicate_qs.filter(content_type__isnull=True)

        if duplicate_qs.exists():
            raise serializers.ValidationError(
                "You already have a pending report for this user or item."
            )

        attrs["reported_user"] = reported_user
        attrs["content_type"] = content_type
        attrs["object_id"] = target_obj.pk if target_obj is not None else None
        return attrs

    def create(self, validated_data: dict) -> Report:
        return Report.objects.create(
            reporter=self.context["request"].user,
            reported_user=validated_data["reported_user"],
            content_type=validated_data["content_type"],
            object_id=validated_data["object_id"],
            reason=validated_data["reason"],
            details=(validated_data.get("details") or "").strip(),
        )


class ContactMessageCreateSerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=80, min_length=1, trim_whitespace=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    discord_handle = serializers.CharField(
        max_length=40, required=False, allow_blank=True, trim_whitespace=True
    )
    topic = serializers.ChoiceField(
        choices=ContactMessage.TOPIC_CHOICES,
        default=ContactMessage.TOPIC_GENERAL,
    )
    message = serializers.CharField(max_length=2000, min_length=1, trim_whitespace=True)
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = ContactMessage
        fields = [
            "id",
            "name",
            "email",
            "discord_handle",
            "topic",
            "message",
            "website",
            "status",
            "created_at",
        ]
        read_only_fields = ["id", "status", "created_at"]

    def validate(self, attrs: dict) -> dict:
        if attrs.get("website"):
            return attrs

        request = self.context.get("request")
        user = request.user if request and request.user.is_authenticated else None
        email = (attrs.get("email") or "").strip()
        discord = (attrs.get("discord_handle") or "").strip()

        if not email and not discord:
            if user and user.email:
                attrs["email"] = user.email
            else:
                raise serializers.ValidationError(
                    "Please provide an email address or Discord handle so we can reply."
                )

        if not (attrs.get("name") or "").strip():
            raise serializers.ValidationError({"name": "Name cannot be blank."})
        if not (attrs.get("message") or "").strip():
            raise serializers.ValidationError({"message": "Message cannot be blank."})

        return attrs
