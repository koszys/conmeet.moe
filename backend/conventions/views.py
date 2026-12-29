from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import CreateAPIView, ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from artist_alley.models import ArtistEntry
from freebies.models import Freebie
from meetups.models import Meetup

from .models import Convention, ConventionMap, ConventionMapPin, ConventionRequest
from .serializers import (
    ConventionDetailSerializer,
    ConventionListSerializer,
    ConventionMapPinSerializer,
    ConventionMapPinUpsertSerializer,
    ConventionRequestCreateSerializer,
)


class ConventionListView(ListAPIView):
    queryset = Convention.objects.filter(is_active=True).order_by("starts_at")
    serializer_class = ConventionListSerializer


class ConventionDetailView(RetrieveAPIView):
    queryset = Convention.objects.filter(is_active=True)
    serializer_class = ConventionDetailSerializer
    lookup_field = "slug"


class ConventionRequestCreateView(CreateAPIView):
    queryset = ConventionRequest.objects.all()
    serializer_class = ConventionRequestCreateSerializer
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "convention_request"

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else None
        serializer.save(submitted_by=user)


def _get_pin_target(pin_type: str, target_id: int, convention: Convention):
    if pin_type == ConventionMapPin.PIN_TYPE_ARTIST:
        return ArtistEntry.objects.filter(pk=target_id, convention=convention).first()
    if pin_type == ConventionMapPin.PIN_TYPE_MEETUP:
        return Meetup.objects.filter(pk=target_id, convention=convention).first()
    if pin_type == ConventionMapPin.PIN_TYPE_FREEBIE:
        return Freebie.objects.filter(pk=target_id, convention=convention).first()
    return None


class ConventionMapPinView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, slug: str):
        convention = get_object_or_404(Convention, slug=slug, is_active=True)
        serializer = ConventionMapPinUpsertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        conv_map = get_object_or_404(
            ConventionMap, pk=data["map_id"], convention=convention
        )
        target = _get_pin_target(data["pin_type"], data["target_id"], convention)
        if target is None:
            return Response(
                {"detail": "Target item not found for this convention."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not request.user.is_staff and target.created_by_id != request.user.id:
            return Response(
                {"detail": "You do not have permission to pin this item."},
                status=status.HTTP_403_FORBIDDEN,
            )

        pin, _created = ConventionMapPin.objects.update_or_create(
            pin_type=data["pin_type"],
            target_id=data["target_id"],
            defaults={
                "map": conv_map,
                "label": data["label"],
                "x_percent": data["x_percent"],
                "y_percent": data["y_percent"],
            },
        )
        return Response(ConventionMapPinSerializer(pin).data, status=status.HTTP_200_OK)

    def delete(self, request, slug: str):
        convention = get_object_or_404(Convention, slug=slug, is_active=True)
        pin_type = request.query_params.get("pin_type")
        target_id = request.query_params.get("target_id")
        if not pin_type or not target_id or not target_id.isdigit():
            return Response(
                {"detail": "pin_type and numeric target_id are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        target = _get_pin_target(pin_type, int(target_id), convention)
        if target is None:
            return Response(
                {"detail": "Target item not found for this convention."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not request.user.is_staff and target.created_by_id != request.user.id:
            return Response(
                {"detail": "You do not have permission to remove this pin."},
                status=status.HTTP_403_FORBIDDEN,
            )

        ConventionMapPin.objects.filter(
            map__convention=convention,
            pin_type=pin_type,
            target_id=int(target_id),
        ).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
