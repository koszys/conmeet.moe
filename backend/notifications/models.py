from django.conf import settings
from django.contrib.contenttypes.fields import GenericForeignKey
from django.contrib.contenttypes.models import ContentType
from django.db import models


class NotificationType(models.TextChoices):
    REPLY = "reply", "Reply"
    COMMENT = "comment", "Comment"
    COMMENT_ON_SAVED = "comment_on_saved", "Comment on saved meetup"
    COMMENT_ON_GOING = "comment_on_going", "Comment on going meetup"
    CONVENTION_REQUEST_APPROVED = (
        "convention_request_approved",
        "Convention request approved",
    )
    CONVENTION_REQUEST_REJECTED = (
        "convention_request_rejected",
        "Convention request rejected",
    )
    MEETUP_DELETION_APPROVED = (
        "meetup_deletion_approved",
        "Meetup deletion approved",
    )
    MEETUP_DELETION_REJECTED = (
        "meetup_deletion_rejected",
        "Meetup deletion rejected",
    )


class Notification(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    type = models.CharField(max_length=32, choices=NotificationType.choices)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_notifications",
    )
    content_type = models.ForeignKey(
        ContentType,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    object_id = models.PositiveBigIntegerField(blank=True, null=True)
    target = GenericForeignKey("content_type", "object_id")
    title = models.CharField(max_length=200, blank=True, default="")
    body = models.CharField(max_length=500, blank=True, default="")
    link = models.CharField(max_length=500, blank=True, default="")
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "is_read", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.type} → {self.user}"
