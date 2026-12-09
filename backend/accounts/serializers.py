from allauth.socialaccount.models import SocialAccount
from rest_framework import serializers

from .models import ContactMessage, User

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
        return sorted(SocialAccount.objects.filter(user=obj).values_list("provider", flat=True))

    def get_provider_emails(self, obj: User) -> dict[str, str]:
        emails: dict[str, str] = {}
        for account in SocialAccount.objects.filter(user=obj):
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

    class Meta:
        model = User
        fields = [
            "username",
            "display_name",
            "avatar",
            "remove_avatar",
        ]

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

        instance.save()
        return instance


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
