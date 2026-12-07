from typing import Any

from conventions.models import ConventionRequest
from django.http import HttpRequest
from django.urls import reverse
from meetups.models import MeetupDeletionRequest


def pending_convention_requests_badge(request: HttpRequest) -> str:
    count = ConventionRequest.objects.filter(status=ConventionRequest.STATUS_PENDING).count()
    return str(count) if count > 0 else ""


def pending_meetup_deletions_badge(request: HttpRequest) -> str:
    count = MeetupDeletionRequest.objects.filter(
        status=MeetupDeletionRequest.STATUS_PENDING
    ).count()
    return str(count) if count > 0 else ""


def total_pending_requests_badge(request: HttpRequest) -> str:
    total = (
        ConventionRequest.objects.filter(status=ConventionRequest.STATUS_PENDING).count()
        + MeetupDeletionRequest.objects.filter(
            status=MeetupDeletionRequest.STATUS_PENDING
        ).count()
    )
    return str(total) if total > 0 else ""


def dashboard_callback(request: HttpRequest, context: dict[str, Any]) -> dict[str, Any]:
    pending_conventions_qs = ConventionRequest.objects.filter(
        status=ConventionRequest.STATUS_PENDING
    ).select_related("submitted_by")
    pending_deletions_qs = MeetupDeletionRequest.objects.filter(
        status=MeetupDeletionRequest.STATUS_PENDING
    ).select_related("requested_by", "meetup")

    con_count = pending_conventions_qs.count()
    del_count = pending_deletions_qs.count()

    context.update(
        {
            "pending_requests": {
                "total": con_count + del_count,
                "convention_count": con_count,
                "deletion_count": del_count,
                "convention_changelist_url": (
                    reverse("admin:conventions_conventionrequest_changelist")
                    + "?status__exact=pending"
                ),
                "deletion_changelist_url": (
                    reverse("admin:meetups_meetupdeletionrequest_changelist")
                    + "?status__exact=pending"
                ),
                "recent_conventions": list(pending_conventions_qs[:5]),
                "recent_deletions": list(pending_deletions_qs[:5]),
            }
        }
    )
    return context
