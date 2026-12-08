import pytest
from accounts.models import ContactMessage
from config.admin_dashboard import pending_contact_messages_badge, total_pending_requests_badge
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client, RequestFactory
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db
User = get_user_model()


@pytest.fixture(autouse=True)
def clear_throttle_cache() -> None:
    cache.clear()


def test_guest_contact_submission_and_validation() -> None:
    client = APIClient()

    # Missing both email and discord_handle -> 400
    resp_no_contact = client.post(
        "/api/v1/contact/",
        {"name": "Miku Fan", "topic": "general", "message": "Hello!"},
        format="json",
    )
    assert resp_no_contact.status_code == status.HTTP_400_BAD_REQUEST

    # Blank message -> 400
    resp_blank_msg = client.post(
        "/api/v1/contact/",
        {"name": "Miku Fan", "email": "fan@example.com", "message": "   "},
        format="json",
    )
    assert resp_blank_msg.status_code == status.HTTP_400_BAD_REQUEST

    # Valid submission with email -> 201
    resp_ok = client.post(
        "/api/v1/contact/",
        {
            "name": "Miku Fan",
            "email": "fan@example.com",
            "discord_handle": "miku#3939",
            "topic": "bug",
            "message": "Found a layout issue on mobile.",
        },
        format="json",
    )
    assert resp_ok.status_code == status.HTTP_201_CREATED
    msg = ContactMessage.objects.get(pk=resp_ok.json()["id"])
    assert msg.submitted_by is None
    assert msg.status == ContactMessage.STATUS_PENDING
    assert msg.topic == ContactMessage.TOPIC_BUG


def test_authenticated_contact_uses_user_email_and_links_user() -> None:
    user = User.objects.create_user(username="cosmo", email="cosmo@example.com")
    client = APIClient()
    client.force_authenticate(user=user)

    resp = client.post(
        "/api/v1/contact/",
        {"name": "Cosmo", "topic": "privacy", "message": "Please help with my account."},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    msg = ContactMessage.objects.get(pk=resp.json()["id"])
    assert msg.submitted_by == user
    assert msg.email == "cosmo@example.com"


def test_contact_honeypot_silently_drops_spam() -> None:
    client = APIClient()
    resp = client.post(
        "/api/v1/contact/",
        {
            "name": "Spam Bot",
            "email": "bot@spam.example",
            "message": "Buy cheap followers",
            "website": "https://spam.example",
        },
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert not ContactMessage.objects.filter(email="bot@spam.example").exists()


def test_contact_rate_limiting() -> None:
    client = APIClient()
    payload = {
        "name": "Rate Test",
        "email": "rate@example.com",
        "message": "Testing rate limit.",
    }
    for _ in range(5):
        assert client.post("/api/v1/contact/", payload, format="json").status_code == status.HTTP_201_CREATED

    resp_limited = client.post("/api/v1/contact/", payload, format="json")
    assert resp_limited.status_code == status.HTTP_429_TOO_MANY_REQUESTS


def test_contact_admin_badges_and_dashboard() -> None:
    admin_user = User.objects.create_superuser(
        username="admin_contact", email="admin_contact@example.com", password="password123"
    )
    ContactMessage.objects.create(
        name="Alice",
        email="alice@example.com",
        topic=ContactMessage.TOPIC_MODERATION,
        message="Need help with a takedown.",
    )

    rf = RequestFactory()
    req = rf.get("/admin/")
    assert pending_contact_messages_badge(req) == "1"
    assert int(total_pending_requests_badge(req)) >= 1

    client = Client()
    client.force_login(admin_user)
    index_resp = client.get("/admin/")
    assert index_resp.status_code == 200
    assert "Contact Messages" in index_resp.content.decode()
    assert "Alice" in index_resp.content.decode()

    changelist_resp = client.get("/admin/accounts/contactmessage/")
    assert changelist_resp.status_code == 200
