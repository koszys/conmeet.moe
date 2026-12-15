import uuid

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models
from django.db.models.signals import post_delete, pre_save
from django.dispatch import receiver
from django.utils import timezone
from imagekit.models import ProcessedImageField
from imagekit.processors import ResizeToFill, ResizeToFit

from config.storage import delete_image_and_cache


def user_avatar_upload_path(instance: "User", filename: str) -> str:
    ext = filename.split(".")[-1].lower() if "." in filename else "webp"
    uid = instance.id or "new"
    return f"avatars/user_{uid}/avatar_{uuid.uuid4().hex[:8]}.{ext}"


user_avatar_upload_path.base_folder = "avatars"  # type: ignore[attr-defined]


class UserRole(models.TextChoices):
    USER = "user", "User"
    ADMIN = "admin", "Admin"


class User(AbstractUser):
    username = models.CharField(
        "username",
        max_length=20,
        unique=True,
        help_text="Required. 20 characters or fewer. Letters, digits and @/./+/-/_ only.",
        validators=[AbstractUser.username_validator],
        error_messages={
            "unique": "A user with that username already exists.",
        },
    )
    display_name = models.CharField(max_length=20, blank=True)
    avatar = ProcessedImageField(
        upload_to=user_avatar_upload_path,
        blank=True,
        null=True,
        processors=[ResizeToFill(256, 256)],
        format="WEBP",
        options={"quality": 85},
    )
    avatar_url = models.CharField(max_length=512, blank=True)
    banner = ProcessedImageField(
        upload_to="banners/",
        blank=True,
        null=True,
        processors=[ResizeToFit(1600, 500)],
        format="WEBP",
        options={"quality": 85},
    )
    role = models.CharField(
        max_length=16,
        choices=UserRole.choices,
        default=UserRole.USER,
    )
    is_guest = models.BooleanField(default=False)
    social_links = models.JSONField(default=dict, blank=True)
    is_banned = models.BooleanField(default=False)
    ban_reason = models.CharField(max_length=500, blank=True, default="")
    banned_at = models.DateTimeField(null=True, blank=True)
    banned_until = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Leave blank for a permanent ban when banned.",
    )
    banned_by = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="banned_users",
    )

    def is_currently_banned(self) -> bool:
        if self.is_banned and self.banned_until and self.banned_until <= timezone.now():
            self.unban()
            return False
        return self.is_banned or not self.is_active

    def ban(self, *, reason: str = "", until=None, by=None) -> None:
        self.is_banned = True
        self.is_active = False
        self.ban_reason = reason[:500]
        self.banned_at = timezone.now()
        self.banned_until = until
        self.banned_by = by
        self.save(
            update_fields=[
                "is_banned",
                "is_active",
                "ban_reason",
                "banned_at",
                "banned_until",
                "banned_by",
            ]
        )

    def unban(self) -> None:
        self.is_banned = False
        self.is_active = True
        self.ban_reason = ""
        self.banned_at = None
        self.banned_until = None
        self.banned_by = None
        self.save(
            update_fields=[
                "is_banned",
                "is_active",
                "ban_reason",
                "banned_at",
                "banned_until",
                "banned_by",
            ]
        )

    @property
    def effective_avatar_url(self) -> str:
        """Return custom uploaded avatar URL if set, falling back to social provider avatar_url."""
        if self.avatar:
            try:
                return self.avatar.url
            except Exception:
                pass
        return self.avatar_url or ""

    def __str__(self) -> str:
        return self.display_name or self.username or str(self.pk)


@receiver(pre_save, sender=User)
def cleanup_user_replaced_avatar(sender, instance: User, **kwargs):
    """When a User's avatar is replaced or removed, delete the old file and cache from storage/CDN."""
    if not instance.pk:
        return
    try:
        old_instance = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return

    old_avatar = old_instance.avatar
    new_avatar = instance.avatar
    old_name = old_avatar.name if old_avatar else None
    new_name = new_avatar.name if new_avatar else None

    if old_name and old_name != new_name:
        delete_image_and_cache(old_avatar)


@receiver(post_delete, sender=User)
def cleanup_user_deleted_avatar(sender, instance: User, **kwargs):
    """Purge avatar file and cache from R2 when a user is deleted."""
    if instance.avatar:
        delete_image_and_cache(instance.avatar)


class ContactMessage(models.Model):
    TOPIC_GENERAL = "general"
    TOPIC_BUG = "bug"
    TOPIC_MODERATION = "moderation"
    TOPIC_PRIVACY = "privacy"
    TOPIC_OTHER = "other"
    TOPIC_CHOICES = [
        (TOPIC_GENERAL, "General"),
        (TOPIC_BUG, "Bug Report"),
        (TOPIC_MODERATION, "Moderation / Takedown"),
        (TOPIC_PRIVACY, "Privacy / Account Deletion"),
        (TOPIC_OTHER, "Other"),
    ]

    STATUS_PENDING = "pending"
    STATUS_RESOLVED = "resolved"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_RESOLVED, "Resolved"),
    ]

    name = models.CharField(max_length=80)
    email = models.EmailField(blank=True)
    discord_handle = models.CharField(max_length=40, blank=True)
    topic = models.CharField(max_length=24, choices=TOPIC_CHOICES, default=TOPIC_GENERAL)
    message = models.TextField(max_length=2000)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="contact_messages",
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    admin_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.get_topic_display()}] {self.name} ({self.get_status_display()})"


class LoginAttempt(models.Model):
    """Audit log of authentication attempts (admin and OAuth) for security monitoring."""

    STATUS_SUCCESS = "success"
    STATUS_FAILED = "failed"
    STATUS_LOCKED = "locked"
    STATUS_CHOICES = [
        (STATUS_SUCCESS, "Success"),
        (STATUS_FAILED, "Failed"),
        (STATUS_LOCKED, "Locked Out"),
    ]

    username = models.CharField(max_length=150, blank=True, db_index=True)
    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="login_attempts",
    )
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True, db_index=True)
    user_agent = models.CharField(max_length=512, blank=True)
    path = models.CharField(max_length=255, blank=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        actor = self.username or (self.user.username if self.user else "unknown")
        return f"[{self.get_status_display()}] {actor} ({self.ip_address or 'unknown IP'})"


class Report(models.Model):
    REASON_SPAM = "spam"
    REASON_HARASSMENT = "harassment"
    REASON_INAPPROPRIATE = "inappropriate"
    REASON_IMPERSONATION = "impersonation"
    REASON_OTHER = "other"
    REASON_CHOICES = [
        (REASON_SPAM, "Spam"),
        (REASON_HARASSMENT, "Harassment"),
        (REASON_INAPPROPRIATE, "Inappropriate content"),
        (REASON_IMPERSONATION, "Impersonation"),
        (REASON_OTHER, "Other"),
    ]

    STATUS_PENDING = "pending"
    STATUS_RESOLVED = "resolved"
    STATUS_DISMISSED = "dismissed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_RESOLVED, "Resolved"),
        (STATUS_DISMISSED, "Dismissed"),
    ]

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="filed_reports",
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reports_against",
    )
    content_type = models.ForeignKey(
        ContentType,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    target = GenericForeignKey("content_type", "object_id")
    reason = models.CharField(max_length=24, choices=REASON_CHOICES)
    details = models.TextField(max_length=1000, blank=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_PENDING)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_reports",
    )
    admin_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "-created_at"]),
            models.Index(fields=["reported_user", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"[{self.get_status_display()}] {self.get_reason_display()} → {self.reported_user}"
