"""Middleware for rate-limiting repeated failed Django admin logins."""

from django.http import HttpRequest, HttpResponse

from .models import LoginAttempt
from .security import (
    ADMIN_LOGIN_PATH,
    get_client_ip,
    is_admin_login_locked,
    record_login_attempt,
)


class AdminLoginRateLimitMiddleware:
    """Block POST /admin/login/ from IPs that exceeded failed login attempts."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        if request.method == "POST" and request.path.startswith(ADMIN_LOGIN_PATH):
            ip_address = get_client_ip(request)
            if is_admin_login_locked(ip_address):
                attempted_username = str(request.POST.get("username") or "")
                record_login_attempt(
                    status=LoginAttempt.STATUS_LOCKED,
                    request=request,
                    username=attempted_username,
                )
                return HttpResponse(
                    "Too many failed login attempts. Try again in 15 minutes.",
                    status=429,
                    content_type="text/plain",
                )
        return self.get_response(request)
