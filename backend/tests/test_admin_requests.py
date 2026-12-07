from datetime import date, datetime, UTC

import pytest
from config.admin_dashboard import (
    pending_convention_requests_badge,
    pending_meetup_deletions_badge,
    total_pending_requests_badge,
)
from conventions.models import Convention, ConventionRequest
from django.contrib.auth import get_user_model
from django.test import Client, RequestFactory
from meetups.models import Meetup, MeetupDeletionRequest

pytestmark = pytest.mark.django_db
User = get_user_model()


def test_pending_request_badges_and_admin_dashboard() -> None:
    admin_user = User.objects.create_superuser(
        username="admin_req_test",
        email="admin_req@example.com",
        password="password123",
    )
    rf = RequestFactory()
    dummy_req = rf.get("/admin/")

    # Initially empty
    assert pending_convention_requests_badge(dummy_req) == ""
    assert pending_meetup_deletions_badge(dummy_req) == ""
    assert total_pending_requests_badge(dummy_req) == ""

    # Create pending and non-pending requests
    con = Convention.objects.create(
        name="Sakura-Con",
        slug="sakura-con",
        starts_at=date(2027, 4, 1),
        ends_at=date(2027, 4, 3),
    )
    meetup = Meetup.objects.create(
        convention=con,
        name="Miku Meetup",
        starts_at=datetime(2027, 4, 1, 14, 0, tzinfo=UTC),
        ends_at=datetime(2027, 4, 1, 15, 0, tzinfo=UTC),
        created_by=admin_user,
    )

    ConventionRequest.objects.create(
        name="Anime Expo",
        starts_at=date(2027, 7, 1),
        ends_at=date(2027, 7, 4),
        status=ConventionRequest.STATUS_PENDING,
    )
    ConventionRequest.objects.create(
        name="Rejected Con",
        starts_at=date(2027, 8, 1),
        ends_at=date(2027, 8, 2),
        status=ConventionRequest.STATUS_REJECTED,
    )
    MeetupDeletionRequest.objects.create(
        meetup=meetup,
        meetup_name=meetup.name,
        convention_name=con.name,
        requested_by=admin_user,
        reason="Duplicate meetup",
        status=MeetupDeletionRequest.STATUS_PENDING,
    )

    assert pending_convention_requests_badge(dummy_req) == "1"
    assert pending_meetup_deletions_badge(dummy_req) == "1"
    assert total_pending_requests_badge(dummy_req) == "2"

    client = Client()
    client.force_login(admin_user)

    # Admin index renders Pending Requests card and items
    index_resp = client.get("/admin/")
    assert index_resp.status_code == 200
    body = index_resp.content.decode()
    assert "Pending Requests" in body
    assert "Anime Expo" in body
    assert "Miku Meetup" in body

    # Both request changelists render 200 with Unfold tabs
    con_req_resp = client.get("/admin/conventions/conventionrequest/")
    assert con_req_resp.status_code == 200
    assert "Meetup Deletion Requests" in con_req_resp.content.decode()

    del_req_resp = client.get("/admin/meetups/meetupdeletionrequest/")
    assert del_req_resp.status_code == 200
    assert "Convention Requests" in del_req_resp.content.decode()
