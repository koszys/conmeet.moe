from django.contrib.contenttypes.models import ContentType

from .models import Notification, NotificationType


def _snippet(text: str, limit: int = 140) -> str:
    cleaned = " ".join((text or "").split())
    if len(cleaned) <= limit:
        return cleaned
    return f"{cleaned[: limit - 1]}…"


def create_notification(
    *,
    user,
    type: str,
    actor=None,
    target=None,
    title: str = "",
    body: str = "",
    link: str = "",
    allow_self: bool = False,
) -> Notification | None:
    if user is None:
        return None
    if not allow_self and actor is not None and user.pk == actor.pk:
        return None

    content_type = ContentType.objects.get_for_model(target) if target is not None else None
    object_id = target.pk if target is not None else None

    return Notification.objects.create(
        user=user,
        type=type,
        actor=actor,
        content_type=content_type,
        object_id=object_id,
        title=title[:200],
        body=body[:500],
        link=link[:500],
    )


def _comment_target_info(comment):
    if comment.meetup_id is not None:
        meetup = comment.meetup
        slug_or_id = meetup.slug or meetup.pk
        return (
            meetup,
            meetup.created_by,
            f'"{meetup.name}"',
            f"/conventions/{meetup.convention.slug}/meetups/{slug_or_id}",
        )
    if comment.album_id is not None:
        album = comment.album
        meetup = album.meetup
        slug_or_id = meetup.slug or meetup.pk
        return (
            album,
            album.created_by,
            f'album "{album.title}"',
            f"/conventions/{meetup.convention.slug}/meetups/{slug_or_id}/gallery/{album.pk}",
        )
    if comment.artist_id is not None:
        artist = comment.artist
        slug_or_id = artist.slug or artist.pk
        return (
            artist,
            artist.created_by,
            f'"{artist.name}"',
            f"/conventions/{artist.convention.slug}/artist-alley/{slug_or_id}",
        )
    return None, None, "", ""


def notify_comment_created(comment) -> None:
    actor = comment.author
    actor_name = actor.username if actor else "Someone"
    target, target_owner, target_label, link = _comment_target_info(comment)
    body = _snippet(comment.body)

    notified_parent_author_id = None
    if comment.parent_id is not None and comment.parent.author_id is not None:
        parent_author = comment.parent.author
        notified_parent_author_id = parent_author.pk
        create_notification(
            user=parent_author,
            type=NotificationType.REPLY,
            actor=actor,
            target=comment,
            title=f"{actor_name} replied to your comment on {target_label}",
            body=body,
            link=link,
        )

    if target_owner is not None and target_owner.pk != notified_parent_author_id:
        create_notification(
            user=target_owner,
            type=NotificationType.COMMENT,
            actor=actor,
            target=target,
            title=f"{actor_name} commented on your {target_label}",
            body=body,
            link=link,
        )


def notify_convention_request_status(
    req,
    *,
    approved: bool,
    convention=None,
    actor=None,
) -> Notification | None:
    if req.submitted_by_id is None:
        return None

    if approved:
        target = convention or req
        link = f"/conventions/{convention.slug}" if convention is not None else "/conventions"
        return create_notification(
            user=req.submitted_by,
            type=NotificationType.CONVENTION_REQUEST_APPROVED,
            actor=actor,
            target=target,
            title=f"Convention request approved: {req.name}",
            body="Your requested convention is now live on ConMeet.",
            link=link,
            allow_self=True,
        )

    rejection_reason = (getattr(req, "rejection_reason", "") or "").strip()
    body = (
        _snippet(f"Reason: {rejection_reason}", limit=500)
        if rejection_reason
        else "Your convention request was not approved."
    )
    return create_notification(
        user=req.submitted_by,
        type=NotificationType.CONVENTION_REQUEST_REJECTED,
        actor=actor,
        target=req,
        title=f"Convention request rejected: {req.name}",
        body=body,
        link="/conventions/request",
        allow_self=True,
    )


def notify_meetup_deletion_status(
    req_obj,
    *,
    approved: bool,
    actor=None,
) -> Notification | None:
    if req_obj.requested_by_id is None:
        return None

    meetup = req_obj.meetup
    if approved:
        link = f"/conventions/{meetup.convention.slug}/meetups" if meetup is not None else "/conventions"
        return create_notification(
            user=req_obj.requested_by,
            type=NotificationType.MEETUP_DELETION_APPROVED,
            actor=actor,
            target=req_obj,
            title=f"Meetup deletion approved: {req_obj.meetup_name}",
            body="Your meetup deletion request was approved and the meetup was removed.",
            link=link,
            allow_self=True,
        )

    if meetup is not None:
        slug_or_id = meetup.slug or meetup.pk
        link = f"/conventions/{meetup.convention.slug}/meetups/{slug_or_id}"
    else:
        link = "/conventions"

    admin_notes = (getattr(req_obj, "admin_notes", "") or "").strip()
    body = (
        _snippet(f"Reason: {admin_notes}", limit=500)
        if admin_notes
        else "Your meetup deletion request was rejected."
    )
    return create_notification(
        user=req_obj.requested_by,
        type=NotificationType.MEETUP_DELETION_REJECTED,
        actor=actor,
        target=meetup or req_obj,
        title=f"Meetup deletion rejected: {req_obj.meetup_name}",
        body=body,
        link=link,
        allow_self=True,
    )
