import pytest
from django.test import Client, override_settings

pytestmark = pytest.mark.django_db


def test_maintenance_mode_disabled_allows_api() -> None:
    with override_settings(MAINTENANCE_MODE=False):
        resp = Client().get("/api/v1/health/")
        assert resp.status_code == 200


def test_maintenance_mode_blocks_api_with_503() -> None:
    with override_settings(MAINTENANCE_MODE=True):
        resp = Client().get("/api/v1/conventions/")
        assert resp.status_code == 503
        assert "maintenance" in resp.json()["detail"].lower()


def test_maintenance_mode_allows_health_and_admin() -> None:
    with override_settings(MAINTENANCE_MODE=True):
        health_resp = Client().get("/api/v1/health/")
        assert health_resp.status_code == 200

        admin_resp = Client().get("/admin/")
        assert admin_resp.status_code in (200, 302)
