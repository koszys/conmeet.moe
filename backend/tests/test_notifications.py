from datetime import UTC, datetime

import pytest
from artist_alley.models import ArtistEntry
from comments.models import Comment
from conventions.admin import ConventionRequestAdmin
from conventions.models import Convention, ConventionRequest
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.messages.storage.fallback import FallbackStorage
from django.test import RequestFactory
from meetups.admin import MeetupDeletionRequestAdmin
from meetups.models import Meetup, MeetupAlbum, MeetupDeletionRequest
from notifications.models import Notification, NotificationType
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db
User = get_user_model()


@pytest.fixture
def regular_user() -> User:
    return User.objects.create_user(
        username="regularuser",
        email="regular@example.com",
        password="password123",
    )


@pytest.fixture
def other_user() -> User:
    return User.objects.create_user(
        username="otheruser",
        email="other@example.com",
        password="password123",
    )


@pytest.fixture
def staff_user() -> User:
    return User.objects.create_user(
        username="staffadmin",
        email="staff@example.com",
        password="password123",
        is_staff=True,
        is_superuser=True,
    )


@pytest.fixture
def convention() -> Convention:
    return Convention.objects.create(
        name="Anime Expo 2027",
        slug="anime-expo-2027",
        venue_name="Los Angeles Convention Center",
        city="Los Angeles",
        country="USA",
        starts_at="2027-07-01",
        ends_at="2027-07-04",
    )


@pytest.fixture
def meetup(convention: Convention, regular_user: User) -> Meetup:
    return Meetup.objects.create(
        convention=convention,
        created_by=regular_user,
        name="Cosplay Gathering",
        slug="cosplay-gathering",
        location="South Hall",
        starts_at=datetime(2027, 7, 1, 14, 0, tzinfo=UTC),
        ends_at=datetime(2027, 7, 1, 16, 0, tzinfo=UTC),
    )


def _admin_request(user: User):
    factory = RequestFactory()
    request = factory.post("/admin/")
    request.user = user
    request.session = {}
    request._messages = FallbackStorage(request)
    return request


def test_comment_on_meetup_notifies_owner_and_suppresses_self(
    regular_user: User, other_user: User, meetup: Meetup
):
    client = APIClient()

    # Owner comments on own meetup -> no self-notification
    client.force_authenticate(user=regular_user)
    res = client.post(
        f"/api/v1/meetups/{meetup.slug}/comments/",
        {"body": "Welcome everyone!"},
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED
    assert Notification.objects.filter(user=regular_user).count() == 0

    # Other user comments on meetup -> notifies meetup owner
    client.force_authenticate(user=other_user)
    res = client.post(
        f"/api/v1/meetups/{meetup.slug}/comments/",
        {"body": "Excited to join!"},
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED

    notif = Notification.objects.get(user=regular_user)
    assert notif.type == NotificationType.COMMENT
    assert notif.actor == other_user
    assert notif.link == f"/conventions/{meetup.convention.slug}/meetups/{meetup.slug}"
    assert "Excited to join!" in notif.body


def test_reply_notifies_parent_author_and_deduplicates_owner(
    regular_user: User, other_user: User, meetup: Meetup
):
    parent = Comment.objects.create(meetup=meetup, author=regular_user, body="Top level")

    client = APIClient()
    client.force_authenticate(user=other_user)
    res = client.post(
        f"/api/v1/meetups/{meetup.slug}/comments/",
        {"body": "Replying to owner", "parent": parent.id},
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED

    # Parent author == meetup owner -> only 1 REPLY notification, not duplicated with COMMENT
    notifs = Notification.objects.filter(user=regular_user)
    assert notifs.count() == 1
    assert notifs.first().type == NotificationType.REPLY


def test_album_and_artist_comments_create_notifications(
    regular_user: User, other_user: User, convention: Convention, meetup: Meetup
):
    album = MeetupAlbum.objects.create(
        meetup=meetup, created_by=regular_user, title="Day 1 Photos"
    )
    artist = ArtistEntry.objects.create(
        convention=convention,
        created_by=regular_user,
        name="Miku Studio",
        slug="miku-studio",
    )

    client = APIClient()
    client.force_authenticate(user=other_user)

    res1 = client.post(
        f"/api/v1/albums/{album.id}/comments/",
        {"body": "Great shots!"},
        format="json",
    )
    assert res1.status_code == status.HTTP_201_CREATED

    res2 = client.post(
        f"/api/v1/artist-alley/{artist.slug}/comments/",
        {"body": "Love your prints!"},
        format="json",
    )
    assert res2.status_code == status.HTTP_201_CREATED

    links = list(Notification.objects.filter(user=regular_user).values_list("link", flat=True))
    assert (
        f"/conventions/{convention.slug}/meetups/{meetup.slug}/gallery/{album.id}" in links
    )
    assert f"/conventions/{convention.slug}/artist-alley/{artist.slug}" in links


def test_convention_request_admin_actions_notify_submitter(
    regular_user: User, staff_user: User
):
    req_approve = ConventionRequest.objects.create(
        name="Sakura Con 2027",
        city="Seattle",
        country="USA",
        starts_at="2027-04-01",
        ends_at="2027-04-03",
        submitted_by=regular_user,
    )
    req_reject = ConventionRequest.objects.create(
        name="Duplicate Con 2027",
        city="Seattle",
        country="USA",
        starts_at="2027-05-01",
        ends_at="2027-05-03",
        submitted_by=regular_user,
        rejection_reason="Already listed on ConMeet.",
    )

    model_admin = ConventionRequestAdmin(ConventionRequest, admin.site)
    req = _admin_request(staff_user)

    model_admin.approve_selected_requests(
        req, ConventionRequest.objects.filter(pk=req_approve.pk)
    )
    model_admin.reject_request_action(req, req_reject.pk)

    approved = Notification.objects.get(
        user=regular_user, type=NotificationType.CONVENTION_REQUEST_APPROVED
    )
    assert approved.link == "/conventions/sakura-con-2027"

    rejected = Notification.objects.get(
        user=regular_user, type=NotificationType.CONVENTION_REQUEST_REJECTED
    )
    assert rejected.link == "/conventions/request"
    assert rejected.body == "Reason: Already listed on ConMeet."


def test_meetup_deletion_admin_actions_notify_requester(
    regular_user: User, staff_user: User, convention: Convention, meetup: Meetup
):
    del_reject = MeetupDeletionRequest.objects.create(
        meetup=meetup,
        meetup_name=meetup.name,
        convention_name=convention.name,
        requested_by=regular_user,
        reason="Mistake",
        admin_notes="Meetup still has active attendees.",
    )
    model_admin = MeetupDeletionRequestAdmin(MeetupDeletionRequest, admin.site)
    req = _admin_request(staff_user)

    model_admin.reject_action(req, del_reject.pk)
    rejected = Notification.objects.get(
        user=regular_user, type=NotificationType.MEETUP_DELETION_REJECTED
    )
    assert rejected.link == f"/conventions/{convention.slug}/meetups/{meetup.slug}"
    assert rejected.body == "Reason: Meetup still has active attendees."

    del_approve = MeetupDeletionRequest.objects.create(
        meetup=meetup,
        meetup_name=meetup.name,
        convention_name=convention.name,
        requested_by=regular_user,
        reason="Cancelled",
    )
    model_admin.approve_and_delete_action(req, del_approve.pk)
    approved = Notification.objects.get(
        user=regular_user, type=NotificationType.MEETUP_DELETION_APPROVED
    )
    assert approved.link == f"/conventions/{convention.slug}/meetups"
    assert not Meetup.objects.filter(pk=meetup.pk).exists()


def test_notification_endpoints_and_permissions(regular_user: User, other_user: User):
    n1 = Notification.objects.create(
        user=regular_user,
        type=NotificationType.COMMENT,
        title="Unread 1",
        body="Body 1",
        link="/conventions",
    )
    n2 = Notification.objects.create(
        user=regular_user,
        type=NotificationType.REPLY,
        title="Read 1",
        body="Body 2",
        link="/conventions",
        is_read=True,
    )
    other_n = Notification.objects.create(
        user=other_user,
        type=NotificationType.COMMENT,
        title="Other",
        body="Other body",
    )

    client = APIClient()
    assert client.get("/api/v1/notifications/").status_code == status.HTTP_401_UNAUTHORIZED
    assert (
        client.get("/api/v1/notifications/unread-count/").status_code
        == status.HTTP_401_UNAUTHORIZED
    )

    client.force_authenticate(user=regular_user)

    count_res = client.get("/api/v1/notifications/unread-count/")
    assert count_res.status_code == status.HTTP_200_OK
    assert count_res.data == {"unread_count": 1}

    list_res = client.get("/api/v1/notifications/")
    assert list_res.status_code == status.HTTP_200_OK
    assert list_res.data["count"] == 2

    unread_res = client.get("/api/v1/notifications/?unread=true")
    assert unread_res.status_code == status.HTTP_200_OK
    assert unread_res.data["count"] == 1
    assert unread_res.data["results"][0]["id"] == n1.id

    # Cannot mark another user's notification read
    forbidden_res = client.post(f"/api/v1/notifications/{other_n.id}/read/")
    assert forbidden_res.status_code == status.HTTP_404_NOT_FOUND

    # Mark single notification read
    read_res = client.post(f"/api/v1/notifications/{n1.id}/read/")
    assert read_res.status_code == status.HTTP_200_OK
    assert read_res.data["is_read"] is True
    assert client.get("/api/v1/notifications/unread-count/").data == {"unread_count": 0}

    # Mark all read
    Notification.objects.create(
        user=regular_user, type=NotificationType.COMMENT, title="Unread 2"
    )
    read_all_res = client.post("/api/v1/notifications/read-all/")
    assert read_all_res.status_code == status.HTTP_200_OK
    assert read_all_res.data == {"marked_read": 1}
    assert client.get("/api/v1/notifications/unread-count/").data == {"unread_count": 0}
    assert Notification.objects.filter(pk=n2.pk, is_read=True).exists()
