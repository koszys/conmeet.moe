from datetime import timedelta
from typing import Any

from accounts.models import ContactMessage, LoginAttempt, Report
from conventions.models import ConventionRequest
from django.http import HttpRequest
from django.urls import reverse
from django.utils import timezone
from meetups.models import MeetupDeletionRequest


def pending_convention_requests_badge(request: HttpRequest) -> str:
    count = ConventionRequest.objects.filter(status=ConventionRequest.STATUS_PENDING).count()
    return str(count) if count > 0 else ""


def pending_meetup_deletions_badge(request: HttpRequest) -> str:
    count = MeetupDeletionRequest.objects.filter(
        status=MeetupDeletionRequest.STATUS_PENDING
    ).count()
    return str(count) if count > 0 else ""


def pending_contact_messages_badge(request: HttpRequest) -> str:
    count = ContactMessage.objects.filter(status=ContactMessage.STATUS_PENDING).count()
    return str(count) if count > 0 else ""


def pending_reports_badge(request: HttpRequest) -> str:
    count = Report.objects.filter(status=Report.STATUS_PENDING).count()
    return str(count) if count > 0 else ""


def failed_logins_24h_badge(request: HttpRequest) -> str:
    cutoff = timezone.now() - timedelta(hours=24)
    count = LoginAttempt.objects.filter(
        status__in=[LoginAttempt.STATUS_FAILED, LoginAttempt.STATUS_LOCKED],
        created_at__gte=cutoff,
    ).count()
    return str(count) if count > 0 else ""


def total_pending_requests_badge(request: HttpRequest) -> str:
    total = (
        ConventionRequest.objects.filter(status=ConventionRequest.STATUS_PENDING).count()
        + MeetupDeletionRequest.objects.filter(
            status=MeetupDeletionRequest.STATUS_PENDING
        ).count()
        + ContactMessage.objects.filter(status=ContactMessage.STATUS_PENDING).count()
        + Report.objects.filter(status=Report.STATUS_PENDING).count()
    )
    return str(total) if total > 0 else ""


def dashboard_callback(request: HttpRequest, context: dict[str, Any]) -> dict[str, Any]:
    pending_conventions_qs = ConventionRequest.objects.filter(
        status=ConventionRequest.STATUS_PENDING
    ).select_related("submitted_by")
    pending_deletions_qs = MeetupDeletionRequest.objects.filter(
        status=MeetupDeletionRequest.STATUS_PENDING
    ).select_related("requested_by", "meetup")
    pending_contacts_qs = ContactMessage.objects.filter(
        status=ContactMessage.STATUS_PENDING
    ).select_related("submitted_by")

    con_count = pending_conventions_qs.count()
    del_count = pending_deletions_qs.count()
    contact_count = pending_contacts_qs.count()

    context.update(
        {
            "pending_requests": {
                "total": con_count + del_count + contact_count,
                "convention_count": con_count,
                "deletion_count": del_count,
                "contact_count": contact_count,
                "convention_changelist_url": (
                    reverse("admin:conventions_conventionrequest_changelist")
                    + "?status__exact=pending"
                ),
                "deletion_changelist_url": (
                    reverse("admin:meetups_meetupdeletionrequest_changelist")
                    + "?status__exact=pending"
                ),
                "contact_changelist_url": (
                    reverse("admin:accounts_contactmessage_changelist")
                    + "?status__exact=pending"
                ),
                "recent_conventions": list(pending_conventions_qs[:5]),
                "recent_deletions": list(pending_deletions_qs[:5]),
                "recent_contacts": list(pending_contacts_qs[:5]),
            }
        }
    )
    return context
