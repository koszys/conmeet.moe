"""Shared helpers for login attempt auditing and admin login rate limiting."""

from django.core.cache import cache
from django.http import HttpRequest

from .models import LoginAttempt

ADMIN_LOGIN_PATH = "/admin/login/"
ADMIN_LOGIN_MAX_ATTEMPTS = 5
ADMIN_LOGIN_LOCKOUT_SECONDS = 15 * 60


def get_client_ip(request: HttpRequest | None) -> str | None:
    """Extract client IP address from X-Forwarded-For or REMOTE_ADDR."""
    if request is None:
        return None
    xff = request.META.get("HTTP_X_FORWARDED_FOR")
    if xff:
        ip = xff.split(",")[0].strip()
        if ip:
            return ip[:45]
    remote_addr = request.META.get("REMOTE_ADDR")
    return remote_addr[:45] if remote_addr else None


def get_user_agent(request: HttpRequest | None) -> str:
    """Return truncated User-Agent header."""
    if request is None:
        return ""
    return (request.META.get("HTTP_USER_AGENT") or "")[:512]


def _failure_cache_key(ip_address: str) -> str:
    return f"admin_login_failures:{ip_address}"


def is_admin_login_locked(ip_address: str | None) -> bool:
    """Return True if the given IP has exceeded the admin login failure threshold."""
    if not ip_address:
        return False
    count = cache.get(_failure_cache_key(ip_address), 0)
    return bool(count >= ADMIN_LOGIN_MAX_ATTEMPTS)


def increment_admin_login_failures(ip_address: str | None) -> int:
    """Increment failed admin login counter for IP with a 15-minute window."""
    if not ip_address:
        return 0
    key = _failure_cache_key(ip_address)
    count = int(cache.get(key, 0)) + 1
    cache.set(key, count, timeout=ADMIN_LOGIN_LOCKOUT_SECONDS)
    return count


def clear_admin_login_failures(ip_address: str | None) -> None:
    """Clear failed admin login counter after a successful admin login."""
    if not ip_address:
        return
    cache.delete(_failure_cache_key(ip_address))


def record_login_attempt(
    *,
    status: str,
    request: HttpRequest | None = None,
    user=None,
    username: str = "",
) -> LoginAttempt:
    """Persist a LoginAttempt audit row without ever storing credentials."""
    resolved_username = username or (getattr(user, "username", "") if user else "")
    return LoginAttempt.objects.create(
        username=resolved_username[:150],
        user=user,
        status=status,
        ip_address=get_client_ip(request),
        user_agent=get_user_agent(request),
        path=(request.path[:255] if request is not None else ""),
    )
