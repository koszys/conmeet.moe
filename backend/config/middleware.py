from collections.abc import Callable

from django.conf import settings
from django.http import HttpRequest, HttpResponse, JsonResponse

_BYPASS_PREFIXES = ("/api/v1/health/", "/admin/", "/static/")


class MaintenanceModeMiddleware:
    """Return 503 JSON for API traffic when MAINTENANCE_MODE is enabled."""

    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        if getattr(settings, "MAINTENANCE_MODE", False) and not request.path.startswith(
            _BYPASS_PREFIXES
        ):
            return JsonResponse(
                {"detail": "Site is currently under maintenance. Please check back soon."},
                status=503,
            )
        return self.get_response(request)
