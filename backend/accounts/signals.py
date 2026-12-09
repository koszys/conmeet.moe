"""Django auth signal receivers for auditing login attempts."""

from django.contrib.auth.signals import user_logged_in, user_login_failed
from django.dispatch import receiver

from .models import LoginAttempt
from .security import (
    ADMIN_LOGIN_PATH,
    clear_admin_login_failures,
    get_client_ip,
    increment_admin_login_failures,
    record_login_attempt,
)


@receiver(user_logged_in)
def log_user_login_success(sender, request, user, **kwargs):
    record_login_attempt(
        status=LoginAttempt.STATUS_SUCCESS,
        request=request,
        user=user,
    )
    if request is not None and request.path.startswith(ADMIN_LOGIN_PATH):
        clear_admin_login_failures(get_client_ip(request))


@receiver(user_login_failed)
def log_user_login_failed(sender, credentials, request, **kwargs):
    attempted_username = ""
    if isinstance(credentials, dict):
        attempted_username = str(
            credentials.get("username") or credentials.get("email") or ""
        )
    record_login_attempt(
        status=LoginAttempt.STATUS_FAILED,
        request=request,
        username=attempted_username,
    )
    if request is not None and request.path.startswith(ADMIN_LOGIN_PATH):
        increment_admin_login_failures(get_client_ip(request))
