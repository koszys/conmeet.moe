import pytest
from accounts.models import LoginAttempt
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import Client
from django.urls import reverse

User = get_user_model()


@pytest.mark.django_db
def test_failed_admin_login_records_attempt_and_locks_out_after_5_failures():
    cache.clear()
    client = Client()
    login_url = reverse("admin:login")

    for i in range(5):
        res = client.post(
            login_url,
            {"username": "attacker", "password": f"wrong-{i}"},
            HTTP_X_FORWARDED_FOR="203.0.113.10, 10.0.0.1",
            HTTP_USER_AGENT="BruteForcer/1.0",
        )
        assert res.status_code == 200

    assert LoginAttempt.objects.filter(status=LoginAttempt.STATUS_FAILED).count() == 5
    first = LoginAttempt.objects.filter(status=LoginAttempt.STATUS_FAILED).first()
    assert first is not None
    assert first.username == "attacker"
    assert first.ip_address == "203.0.113.10"
    assert first.path == "/admin/login/"
    assert first.user_agent == "BruteForcer/1.0"

    # 6th attempt should be locked out with HTTP 429
    res_locked = client.post(
        login_url,
        {"username": "attacker", "password": "wrong-again"},
        HTTP_X_FORWARDED_FOR="203.0.113.10",
    )
    assert res_locked.status_code == 429
    assert LoginAttempt.objects.filter(status=LoginAttempt.STATUS_LOCKED).count() == 1
    cache.clear()


@pytest.mark.django_db
def test_successful_admin_login_records_attempt_and_clears_failures():
    cache.clear()
    staff = User.objects.create_user(
        username="admin_tester",
        email="admin_tester@conmeet.moe",
        password="strong-password-123",
        is_staff=True,
        is_superuser=True,
    )
    client = Client()
    login_url = reverse("admin:login")

    # Record 2 failed attempts first
    for _ in range(2):
        client.post(
            login_url,
            {"username": "admin_tester", "password": "bad"},
            REMOTE_ADDR="198.51.100.5",
        )

    res = client.post(
        login_url,
        {"username": "admin_tester", "password": "strong-password-123"},
        REMOTE_ADDR="198.51.100.5",
    )
    assert res.status_code == 302

    success = LoginAttempt.objects.filter(status=LoginAttempt.STATUS_SUCCESS).first()
    assert success is not None
    assert success.user == staff
    assert success.username == "admin_tester"
    assert success.ip_address == "198.51.100.5"
    assert cache.get("admin_login_failures:198.51.100.5") is None
    cache.clear()


@pytest.mark.django_db
def test_login_attempt_admin_changelist_renders_and_is_read_only():
    staff = User.objects.create_user(
        username="staff_viewer",
        email="staff_viewer@conmeet.moe",
        password="strong-password-123",
        is_staff=True,
        is_superuser=True,
    )
    LoginAttempt.objects.create(
        username="probe",
        status=LoginAttempt.STATUS_FAILED,
        ip_address="192.0.2.1",
        path="/admin/login/",
    )

    client = Client()
    client.force_login(staff)

    changelist_url = reverse("admin:accounts_loginattempt_changelist")
    res = client.get(changelist_url)
    assert res.status_code == 200
    assert b"probe" in res.content

    add_url = reverse("admin:accounts_loginattempt_add")
    assert client.get(add_url).status_code == 403
