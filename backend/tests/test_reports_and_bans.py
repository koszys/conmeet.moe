from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

import pytest
from accounts.adapters import CustomSocialAccountAdapter
from accounts.admin import ReportAdmin
from accounts.models import Report
from allauth.core.exceptions import ImmediateHttpResponse
from allauth.socialaccount.models import SocialAccount
from comments.models import Comment
from conventions.models import Convention
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.contrib.messages.storage.fallback import FallbackStorage
from django.test import RequestFactory
from django.utils import timezone
from meetups.models import Meetup
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db
User = get_user_model()


@pytest.fixture
def reporter_user() -> User:
    return User.objects.create_user(
        username="reporter",
        email="reporter@example.com",
        password="password123",
    )


@pytest.fixture
def target_user() -> User:
    return User.objects.create_user(
        username="targetuser",
        display_name="Target Display",
        email="target@example.com",
        password="password123",
    )


@pytest.fixture
def staff_user() -> User:
    return User.objects.create_user(
        username="modadmin",
        email="mod@example.com",
        password="password123",
        is_staff=True,
        is_superuser=True,
    )


def _admin_request(user: User):
    factory = RequestFactory()
    request = factory.post("/admin/")
    request.user = user
    request.session = {}
    request._messages = FallbackStorage(request)
    return request


def test_social_links_update_and_public_profile(target_user: User):
    client = APIClient()
    client.force_authenticate(user=target_user)

    res = client.patch(
        "/api/v1/auth/me/",
        {
            "social_links": {
                "instagram": "https://instagram.com/target",
                "twitter": "https://x.com/target",
                "invalid_key": "https://ignored.example.com",
            }
        },
        format="json",
    )
    assert res.status_code == status.HTTP_200_OK
    assert res.data["social_links"] == {
        "instagram": "https://instagram.com/target",
        "twitter": "https://x.com/target",
    }

    anon = APIClient()
    pub_res = anon.get(f"/api/v1/users/{target_user.username}/")
    assert pub_res.status_code == status.HTTP_200_OK
    assert pub_res.data["username"] == target_user.username
    assert pub_res.data["display_name"] == "Target Display"
    assert pub_res.data["social_links"] == {
        "instagram": "https://instagram.com/target",
        "twitter": "https://x.com/target",
    }


def test_create_report_and_prevent_self_or_duplicate(
    reporter_user: User, target_user: User
):
    convention = Convention.objects.create(
        name="Anime Expo 2027",
        slug="anime-expo-2027",
        city="LA",
        country="USA",
        starts_at="2027-07-01",
        ends_at="2027-07-04",
    )
    meetup = Meetup.objects.create(
        convention=convention,
        created_by=target_user,
        name="Gathering",
        slug="gathering",
        starts_at=datetime(2027, 7, 1, 14, 0, tzinfo=UTC),
        ends_at=datetime(2027, 7, 1, 16, 0, tzinfo=UTC),
    )
    comment = Comment.objects.create(meetup=meetup, author=target_user, body="Bad comment")

    client = APIClient()
    assert (
        client.post("/api/v1/reports/", {"reported_user_id": target_user.id, "reason": "spam"}).status_code
        == status.HTTP_401_UNAUTHORIZED
    )

    client.force_authenticate(user=reporter_user)

    # Cannot report self
    self_res = client.post(
        "/api/v1/reports/",
        {"reported_user_id": reporter_user.id, "reason": "spam"},
        format="json",
    )
    assert self_res.status_code == status.HTTP_400_BAD_REQUEST

    # Report comment -> resolves target & reported_user
    res = client.post(
        "/api/v1/reports/",
        {
            "target_type": "comment",
            "target_id": comment.id,
            "reason": "harassment",
            "details": "Rude reply",
        },
        format="json",
    )
    assert res.status_code == status.HTTP_201_CREATED
    report = Report.objects.get(pk=res.data["id"])
    assert report.reported_user == target_user
    assert report.target == comment

    # Duplicate pending report for same comment blocked
    dup_res = client.post(
        "/api/v1/reports/",
        {"target_type": "comment", "target_id": comment.id, "reason": "spam"},
        format="json",
    )
    assert dup_res.status_code == status.HTTP_400_BAD_REQUEST


def test_report_admin_actions_and_ban_enforcement(
    reporter_user: User, target_user: User, staff_user: User
):
    SocialAccount.objects.create(user=target_user, provider="google", uid="google-uid-1")
    report = Report.objects.create(
        reporter=reporter_user,
        reported_user=target_user,
        reason=Report.REASON_SPAM,
        details="Spamming links",
    )

    model_admin = ReportAdmin(Report, admin.site)
    req = _admin_request(staff_user)
    model_admin.ban_reported_user_action(req, report.pk)

    target_user.refresh_from_db()
    report.refresh_from_db()
    assert target_user.is_banned is True
    assert target_user.is_active is False
    assert report.status == Report.STATUS_RESOLVED

    # Public profile returns 404 for banned user
    assert APIClient().get(f"/api/v1/users/{target_user.username}/").status_code == 404

    # OAuth login redirects banned user to /login?error=banned
    factory = RequestFactory()
    oauth_req = factory.get("/accounts/google/login/callback/")
    oauth_req.session = {}
    sociallogin = SimpleNamespace(
        account=SimpleNamespace(provider="google", uid="google-uid-1"),
        user=target_user,
        state={},
    )
    with pytest.raises(ImmediateHttpResponse) as exc_info:
        CustomSocialAccountAdapter().pre_social_login(oauth_req, sociallogin)
    assert "/login?error=banned" in exc_info.value.response["Location"]


def test_timed_ban_auto_expires(target_user: User):
    past = timezone.now() - timedelta(minutes=5)
    target_user.ban(reason="Cooldown", until=past)
    assert target_user.is_currently_banned() is False
    target_user.refresh_from_db()
    assert target_user.is_banned is False
    assert target_user.is_active is True


def test_user_and_report_admin_changelists_render(
    client, staff_user: User, reporter_user: User, target_user: User
):
    Report.objects.create(
        reporter=reporter_user,
        reported_user=target_user,
        reason=Report.REASON_SPAM,
    )
    client.force_login(staff_user)
    assert client.get("/admin/accounts/user/").status_code == 200
    assert client.get("/admin/accounts/report/").status_code == 200
