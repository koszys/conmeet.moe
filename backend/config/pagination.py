"""Shared DRF pagination classes and helpers."""

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class StandardResultsSetPagination(PageNumberPagination):
    page_size = 24
    page_size_query_param = "page_size"
    max_page_size = 100


def empty_paginated_response() -> Response:
    """Return an empty paginated envelope matching StandardResultsSetPagination."""
    return Response({"count": 0, "next": None, "previous": None, "results": []})
