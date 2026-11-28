import json

from conventions.models import Convention
from django.db import transaction
from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from meetups.permissions import IsAuthorOrReadOnly
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    ArtistAlleySetting,
    ArtistEntry,
    ArtistFavorite,
    ArtistInfographic,
    ArtistPhoto,
)
from .serializers import (
    ArtistAlleySettingSerializer,
    ArtistEntryCreateUpdateSerializer,
    ArtistEntryDetailSerializer,
    ArtistEntryListSerializer,
)

MAX_PHOTOS_PER_ENTRY = 30
MAX_INFOGRAPHICS_PER_ENTRY = 10


def _parse_captions(raw_captions) -> list[str]:
    if not raw_captions:
        return []
    if isinstance(raw_captions, list):
        return [str(c) for c in raw_captions]
    if isinstance(raw_captions, str):
        try:
            parsed = json.loads(raw_captions)
            if isinstance(parsed, list):
                return [str(c) for c in parsed]
        except Exception:
            pass
    return []


def get_artist_by_pk_or_slug(
    lookup: str | int,
    queryset=None,
    convention_slug: str | None = None,
) -> ArtistEntry:
    """Resolve an ArtistEntry by numeric ID or slug with 404 fallback."""
    if queryset is None:
        queryset = ArtistEntry.objects.all()
    if convention_slug:
        queryset = queryset.filter(convention__slug=convention_slug)
    lookup_str = str(lookup)
    if lookup_str.isdigit():
        obj = queryset.filter(Q(id=int(lookup_str)) | Q(slug=lookup_str)).first()
    else:
        obj = queryset.filter(slug=lookup_str).first()
    if not obj:
        raise Http404(f"No ArtistEntry matches identifier: {lookup}")
    return obj


class ArtistAlleySettingsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings = ArtistAlleySetting.get_settings()
        serializer = ArtistAlleySettingSerializer(settings)
        return Response(serializer.data)


class ConventionArtistListCreateView(generics.ListCreateAPIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_convention(self) -> Convention:
        if not hasattr(self, "_cached_convention"):
            slug = self.kwargs.get("slug")
            self._cached_convention = get_object_or_404(Convention, slug=slug, is_active=True)
        return self._cached_convention

    def get(self, request, *args, **kwargs):
        convention = self.get_convention()
        settings = ArtistAlleySetting.get_settings()
        if settings.unmount_all_artist_alley or convention.unmount_artist_alley:
            return Response([])
        return super().get(request, *args, **kwargs)

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ArtistEntryCreateUpdateSerializer
        return ArtistEntryListSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        user = self.request.user
        if user and user.is_authenticated:
            convention = self.get_convention()
            context["favorite_artists_set"] = set(
                ArtistFavorite.objects.filter(
                    user=user, artist__convention=convention
                ).values_list("artist_id", flat=True)
            )
        return context

    def get_queryset(self):
        convention = self.get_convention()
        qs = (
            ArtistEntry.objects.filter(convention=convention)
            .select_related("convention", "created_by", "cover_photo")
            .prefetch_related("photos")
        )

        user = self.request.user
        if not user or not user.is_staff:
            qs = qs.filter(unmount_entry=False)

        tab_param = self.request.query_params.get("tab", "all")
        saved_param = self.request.query_params.get("saved")
        if tab_param == "saved" or (saved_param and saved_param.lower() in ("true", "1")):
            qs = qs.filter(favorites__user=user) if user.is_authenticated else qs.none()

        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(name__icontains=q)
                | Q(table_number__icontains=q)
                | Q(location__icontains=q)
                | Q(description__icontains=q)
            )

        tag = (self.request.query_params.get("tag") or "").strip()
        if tag:
            qs = qs.filter(tags__contains=[tag])

        return qs.order_by("-created_at")

    @transaction.atomic
    def perform_create(self, serializer):
        convention = self.get_convention()
        settings = ArtistAlleySetting.get_settings()
        if settings.unmount_all_artist_alley:
            raise PermissionDenied("Artist Alley is disabled sitewide.")
        if convention.unmount_artist_alley:
            raise PermissionDenied("Artist Alley is disabled for this convention.")

        photos = self.request.FILES.getlist("photos")
        if len(photos) > MAX_PHOTOS_PER_ENTRY:
            raise ValidationError(
                {"photos": f"You can upload a maximum of {MAX_PHOTOS_PER_ENTRY} photos per entry."}
            )

        infographics = self.request.FILES.getlist("infographics")
        if len(infographics) > MAX_INFOGRAPHICS_PER_ENTRY:
            raise ValidationError(
                {
                    "infographics": (
                        f"You can upload a maximum of {MAX_INFOGRAPHICS_PER_ENTRY} "
                        "infographics per entry."
                    )
                }
            )

        captions = _parse_captions(self.request.data.get("captions"))
        cover_index_raw = self.request.data.get("cover_index")
        try:
            cover_index = int(cover_index_raw) if cover_index_raw is not None else 0
        except (TypeError, ValueError):
            cover_index = 0

        entry = serializer.save(convention=convention, created_by=self.request.user)

        for idx, file in enumerate(infographics):
            ArtistInfographic.objects.create(artist=entry, image=file, order=idx)

        created_photos: list[ArtistPhoto] = []
        for idx, file in enumerate(photos):
            caption = captions[idx] if idx < len(captions) else ""
            photo = ArtistPhoto.objects.create(
                artist=entry,
                image=file,
                caption=caption[:255],
                order=idx,
            )
            created_photos.append(photo)

        entry.photos_count = len(created_photos)
        if created_photos:
            safe_idx = cover_index if 0 <= cover_index < len(created_photos) else 0
            entry.cover_photo = created_photos[safe_idx]
        entry.save(update_fields=["photos_count", "cover_photo"])


class ArtistDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthorOrReadOnly]

    def get_object(self):
        queryset = self.filter_queryset(self.get_queryset())
        lookup = self.kwargs.get("pk")
        convention_slug = self.request.query_params.get("convention")
        obj = get_artist_by_pk_or_slug(
            lookup,
            queryset=queryset,
            convention_slug=convention_slug,
        )
        self.check_object_permissions(self.request, obj)
        return obj

    def get_queryset(self):
        qs = ArtistEntry.objects.select_related(
            "convention", "created_by", "cover_photo"
        ).prefetch_related("photos", "infographics")
        user = self.request.user
        if not user or not user.is_staff:
            settings = ArtistAlleySetting.get_settings()
            if settings.unmount_all_artist_alley:
                return qs.none()
            qs = qs.filter(unmount_entry=False, convention__unmount_artist_alley=False)
        return qs

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return ArtistEntryCreateUpdateSerializer
        return ArtistEntryDetailSerializer

    @transaction.atomic
    def perform_update(self, serializer):
        entry = serializer.save()

        # Handle deletion of photos
        delete_ids_raw = self.request.data.get("delete_photo_ids")
        if delete_ids_raw:
            if isinstance(delete_ids_raw, str):
                delete_ids = [
                    int(x.strip()) for x in delete_ids_raw.split(",") if x.strip().isdigit()
                ]
            elif isinstance(delete_ids_raw, list):
                delete_ids = [int(x) for x in delete_ids_raw if str(x).isdigit()]
            else:
                delete_ids = []

            if delete_ids:
                ArtistPhoto.objects.filter(artist=entry, id__in=delete_ids).delete()

        # Handle updating captions on existing photos
        existing_captions_raw = self.request.data.get("existing_captions")
        if existing_captions_raw:
            parsed_captions = {}
            if isinstance(existing_captions_raw, dict):
                parsed_captions = existing_captions_raw
            elif isinstance(existing_captions_raw, str):
                try:
                    loaded = json.loads(existing_captions_raw)
                    if isinstance(loaded, dict):
                        parsed_captions = loaded
                except Exception:
                    parsed_captions = {}

            if parsed_captions:
                for photo in entry.photos.all():
                    key = str(photo.id)
                    if key in parsed_captions:
                        new_cap = str(parsed_captions[key])[:255]
                        if photo.caption != new_cap:
                            photo.caption = new_cap
                            photo.save(update_fields=["caption"])

        # Handle appending new photos
        new_photos = self.request.FILES.getlist("photos")
        current_count = entry.photos.count()
        created_photos: list[ArtistPhoto] = []
        if new_photos:
            if current_count + len(new_photos) > MAX_PHOTOS_PER_ENTRY:
                raise ValidationError(
                    {
                        "photos": (
                            f"Max {MAX_PHOTOS_PER_ENTRY} photos allowed. Current: {current_count}, "
                            f"adding: {len(new_photos)}."
                        )
                    }
                )
            captions = _parse_captions(self.request.data.get("captions"))
            for idx, file in enumerate(new_photos):
                caption = captions[idx] if idx < len(captions) else ""
                created_photos.append(
                    ArtistPhoto.objects.create(
                        artist=entry,
                        image=file,
                        caption=caption[:255],
                        order=current_count + idx,
                    )
                )

        cover_index_raw = self.request.data.get("cover_index")
        if cover_index_raw is not None and created_photos:
            try:
                cover_index = int(cover_index_raw)
                if 0 <= cover_index < len(created_photos):
                    entry.cover_photo = created_photos[cover_index]
            except (TypeError, ValueError):
                pass

        # Handle deletion of infographics
        delete_infographic_ids_raw = self.request.data.get("delete_infographic_ids")
        if delete_infographic_ids_raw:
            if isinstance(delete_infographic_ids_raw, str):
                delete_info_ids = [
                    int(x.strip())
                    for x in delete_infographic_ids_raw.split(",")
                    if x.strip().isdigit()
                ]
            elif isinstance(delete_infographic_ids_raw, list):
                delete_info_ids = [int(x) for x in delete_infographic_ids_raw if str(x).isdigit()]
            else:
                delete_info_ids = []

            if delete_info_ids:
                ArtistInfographic.objects.filter(artist=entry, id__in=delete_info_ids).delete()

        # Handle appending new infographics
        new_infographics = self.request.FILES.getlist("infographics")
        current_info_count = entry.infographics.count()
        if new_infographics:
            if current_info_count + len(new_infographics) > MAX_INFOGRAPHICS_PER_ENTRY:
                raise ValidationError(
                    {
                        "infographics": (
                            f"Max {MAX_INFOGRAPHICS_PER_ENTRY} infographics allowed. "
                            f"Current: {current_info_count}, adding: {len(new_infographics)}."
                        )
                    }
                )
            for idx, file in enumerate(new_infographics):
                ArtistInfographic.objects.create(
                    artist=entry,
                    image=file,
                    order=current_info_count + idx,
                )

        # Ensure cover_photo belongs to this entry if explicitly set, or fallback
        if entry.cover_photo_id and not ArtistPhoto.objects.filter(
            id=entry.cover_photo_id, artist=entry
        ).exists():
            entry.cover_photo = None

        entry.photos_count = entry.photos.count()
        if not entry.cover_photo and entry.photos_count > 0:
            entry.cover_photo = entry.photos.first()

        entry.save(update_fields=["photos_count", "cover_photo"])


class ArtistFavoriteToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: str):
        entry = get_artist_by_pk_or_slug(pk)
        if not request.user.is_staff:
            if (
                entry.unmount_entry
                or entry.convention.unmount_artist_alley
                or ArtistAlleySetting.get_settings().unmount_all_artist_alley
            ):
                raise Http404

        fav_obj = ArtistFavorite.objects.filter(user=request.user, artist=entry).first()
        if fav_obj:
            fav_obj.delete()
            is_favorited = False
        else:
            ArtistFavorite.objects.create(user=request.user, artist=entry)
            is_favorited = True

        favorites_count = entry.favorites.count()
        entry.favorites_count = favorites_count
        entry.save(update_fields=["favorites_count"])

        return Response(
            {"is_favorited": is_favorited, "favorites_count": favorites_count},
            status=status.HTTP_200_OK,
        )
