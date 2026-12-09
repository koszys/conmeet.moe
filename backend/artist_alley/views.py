import json

from config.pagination import StandardResultsSetPagination, empty_paginated_response
from config.utils import get_object_by_pk_or_slug, parse_int_id_list
from config.validators import validate_uploaded_images
from conventions.models import Convention
from django.core.files.base import ContentFile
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
    ArtistTemplate,
    ArtistTemplateInfographic,
    ArtistTemplatePhoto,
)
from .serializers import (
    ArtistAlleySettingSerializer,
    ArtistEntryCreateUpdateSerializer,
    ArtistEntryDetailSerializer,
    ArtistEntryListSerializer,
    ArtistTemplateCreateUpdateSerializer,
    ArtistTemplateSerializer,
)

MAX_PHOTOS_PER_ENTRY = 30
MAX_INFOGRAPHICS_PER_ENTRY = 10
MAX_TEMPLATES_PER_USER = 5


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


def _parse_captions_map(raw_captions) -> dict[str, str]:
    if not raw_captions:
        return {}
    if isinstance(raw_captions, dict):
        return {str(k): str(v) for k, v in raw_captions.items()}
    if isinstance(raw_captions, str):
        try:
            loaded = json.loads(raw_captions)
            if isinstance(loaded, dict):
                return {str(k): str(v) for k, v in loaded.items()}
        except Exception:
            pass
    return {}


def _parse_bool(value, *, default: bool = False) -> bool:
    if value is None:
        return default
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() in ("1", "true", "yes", "on")


def _copy_image_to_content(source_field, fallback_name: str = "image.webp") -> ContentFile | None:
    """Read an existing FieldFile from storage into an in-memory ContentFile for cloning."""
    if not source_field:
        return None
    try:
        with source_field.open("rb") as fh:
            data = fh.read()
        filename = source_field.name.rsplit("/", 1)[-1] if source_field.name else fallback_name
        return ContentFile(data, name=filename)
    except Exception:
        return None


def _clone_cover_and_media(
    source_cover,
    source_infographics,
    source_photos,
    target_parent,
    *,
    parent_kwarg: str,
    infographic_model,
    photo_model,
    keep_cover: bool = True,
    caption_overrides: dict[str, str] | None = None,
) -> tuple[int, list]:
    """Clone cover, infographics, and photos from an ArtistEntry or ArtistTemplate."""
    if keep_cover and source_cover:
        cloned_cover = _copy_image_to_content(source_cover, "cover.webp")
        if cloned_cover is not None:
            target_parent.cover_image = cloned_cover
            target_parent.save(update_fields=["cover_image"])

    info_order = 0
    for item in source_infographics:
        cloned_info = _copy_image_to_content(item.image, "infographic.webp")
        if cloned_info is not None:
            infographic_model.objects.create(
                **{parent_kwarg: target_parent},
                image=cloned_info,
                order=info_order,
            )
            info_order += 1

    created_photos: list = []
    overrides = caption_overrides or {}
    for item in source_photos:
        cloned_photo = _copy_image_to_content(item.image, "photo.webp")
        if cloned_photo is not None:
            cap = overrides.get(str(item.id), item.caption)
            created_photos.append(
                photo_model.objects.create(
                    **{parent_kwarg: target_parent},
                    image=cloned_photo,
                    caption=str(cap)[:255],
                    order=len(created_photos),
                )
            )

    return info_order, created_photos


def _apply_media_updates(
    request,
    parent,
    *,
    parent_kwarg: str,
    photo_model,
    infographic_model,
) -> list:
    """Shared media update handler for ArtistEntry and ArtistTemplate."""
    delete_ids = parse_int_id_list(request.data.get("delete_photo_ids"))
    if delete_ids:
        photo_model.objects.filter(**{parent_kwarg: parent, "id__in": delete_ids}).delete()

    parsed_captions = _parse_captions_map(request.data.get("existing_captions"))
    if parsed_captions:
        for photo in parent.photos.all():
            key = str(photo.id)
            if key in parsed_captions:
                new_cap = parsed_captions[key][:255]
                if photo.caption != new_cap:
                    photo.caption = new_cap
                    photo.save(update_fields=["caption"])

    new_photos = request.FILES.getlist("photos")
    current_count = parent.photos.count()
    created_photos: list = []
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
        validate_uploaded_images(new_photos, field_name="photos")
        captions = _parse_captions(request.data.get("captions"))
        for idx, file in enumerate(new_photos):
            caption = captions[idx] if idx < len(captions) else ""
            created_photos.append(
                photo_model.objects.create(
                    **{parent_kwarg: parent},
                    image=file,
                    caption=caption[:255],
                    order=current_count + idx,
                )
            )

    delete_info_ids = parse_int_id_list(request.data.get("delete_infographic_ids"))
    if delete_info_ids:
        infographic_model.objects.filter(
            **{parent_kwarg: parent, "id__in": delete_info_ids}
        ).delete()

    new_infographics = request.FILES.getlist("infographics")
    current_info_count = parent.infographics.count()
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
        validate_uploaded_images(new_infographics, field_name="infographics")
        for idx, file in enumerate(new_infographics):
            infographic_model.objects.create(
                **{parent_kwarg: parent},
                image=file,
                order=current_info_count + idx,
            )

    return created_photos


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
    return get_object_by_pk_or_slug(lookup, queryset, label="ArtistEntry")


class ArtistAlleySettingsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings = ArtistAlleySetting.get_settings()
        serializer = ArtistAlleySettingSerializer(settings)
        return Response(serializer.data)


class ConventionArtistListCreateView(generics.ListCreateAPIView):
    pagination_class = StandardResultsSetPagination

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
            return empty_paginated_response()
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
        infographics = self.request.FILES.getlist("infographics")
        validate_uploaded_images(photos, field_name="photos")
        validate_uploaded_images(infographics, field_name="infographics")

        template = None
        kept_template_photos: list[ArtistTemplatePhoto] = []
        kept_template_infographics: list[ArtistTemplateInfographic] = []
        keep_template_cover = False
        template_id_raw = self.request.data.get("template_id")
        if template_id_raw not in (None, ""):
            try:
                tpl_id = int(template_id_raw)
            except (TypeError, ValueError) as exc:
                raise ValidationError({"template_id": "Invalid template_id."}) from exc
            template = get_object_or_404(
                ArtistTemplate.objects.prefetch_related("photos", "infographics"),
                id=tpl_id,
                created_by=self.request.user,
            )
            keep_template_cover = (
                "cover_image" not in self.request.FILES
                and _parse_bool(self.request.data.get("template_keep_cover"), default=True)
            )
            if "template_infographic_ids" in self.request.data:
                kept_info_ids = set(
                    parse_int_id_list(self.request.data.get("template_infographic_ids"))
                )
                kept_template_infographics = [
                    item for item in template.infographics.all() if item.id in kept_info_ids
                ]
            else:
                kept_template_infographics = list(template.infographics.all())

            if "template_photo_ids" in self.request.data:
                kept_photo_ids = set(
                    parse_int_id_list(self.request.data.get("template_photo_ids"))
                )
                kept_template_photos = [
                    item for item in template.photos.all() if item.id in kept_photo_ids
                ]
            else:
                kept_template_photos = list(template.photos.all())

        total_photos = len(kept_template_photos) + len(photos)
        if total_photos > MAX_PHOTOS_PER_ENTRY:
            raise ValidationError(
                {"photos": f"You can upload a maximum of {MAX_PHOTOS_PER_ENTRY} photos per entry."}
            )

        total_infographics = len(kept_template_infographics) + len(infographics)
        if total_infographics > MAX_INFOGRAPHICS_PER_ENTRY:
            raise ValidationError(
                {
                    "infographics": (
                        f"You can upload a maximum of {MAX_INFOGRAPHICS_PER_ENTRY} "
                        "infographics per entry."
                    )
                }
            )

        captions = _parse_captions(self.request.data.get("captions"))
        template_captions_map = _parse_captions_map(
            self.request.data.get("template_photo_captions")
        )
        cover_index_raw = self.request.data.get("cover_index")
        try:
            cover_index = int(cover_index_raw) if cover_index_raw is not None else 0
        except (TypeError, ValueError):
            cover_index = 0

        entry = serializer.save(convention=convention, created_by=self.request.user)

        info_order = 0
        created_photos: list[ArtistPhoto] = []
        if template:
            info_order, created_photos = _clone_cover_and_media(
                template.cover_image,
                kept_template_infographics,
                kept_template_photos,
                entry,
                parent_kwarg="artist",
                infographic_model=ArtistInfographic,
                photo_model=ArtistPhoto,
                keep_cover=keep_template_cover,
                caption_overrides=template_captions_map,
            )

        for file in infographics:
            ArtistInfographic.objects.create(artist=entry, image=file, order=info_order)
            info_order += 1

        photo_order = len(created_photos)
        for idx, file in enumerate(photos):
            caption = captions[idx] if idx < len(captions) else ""
            photo = ArtistPhoto.objects.create(
                artist=entry,
                image=file,
                caption=caption[:255],
                order=photo_order,
            )
            created_photos.append(photo)
            photo_order += 1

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

        created_photos = _apply_media_updates(
            self.request,
            entry,
            parent_kwarg="artist",
            photo_model=ArtistPhoto,
            infographic_model=ArtistInfographic,
        )

        cover_index_raw = self.request.data.get("cover_index")
        if cover_index_raw is not None and created_photos:
            try:
                cover_index = int(cover_index_raw)
                if 0 <= cover_index < len(created_photos):
                    entry.cover_photo = created_photos[cover_index]
            except (TypeError, ValueError):
                pass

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


class ArtistTemplateListCreateView(generics.ListCreateAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            ArtistTemplate.objects.filter(created_by=self.request.user)
            .prefetch_related("photos", "infographics")
            .order_by("-updated_at")
        )

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ArtistTemplateCreateUpdateSerializer
        return ArtistTemplateSerializer

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        if ArtistTemplate.objects.filter(created_by=request.user).count() >= MAX_TEMPLATES_PER_USER:
            raise ValidationError(
                {
                    "template_name": (
                        f"You can save a maximum of {MAX_TEMPLATES_PER_USER} templates."
                    )
                }
            )
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        photos = request.FILES.getlist("photos")
        if len(photos) > MAX_PHOTOS_PER_ENTRY:
            raise ValidationError(
                {"photos": f"You can upload a maximum of {MAX_PHOTOS_PER_ENTRY} photos per template."}
            )
        infographics = request.FILES.getlist("infographics")
        if len(infographics) > MAX_INFOGRAPHICS_PER_ENTRY:
            raise ValidationError(
                {
                    "infographics": (
                        f"You can upload a maximum of {MAX_INFOGRAPHICS_PER_ENTRY} "
                        "infographics per template."
                    )
                }
            )

        validate_uploaded_images(photos, field_name="photos")
        validate_uploaded_images(infographics, field_name="infographics")

        template = serializer.save(created_by=request.user)

        for idx, file in enumerate(infographics):
            ArtistTemplateInfographic.objects.create(template=template, image=file, order=idx)

        captions = _parse_captions(request.data.get("captions"))
        for idx, file in enumerate(photos):
            caption = captions[idx] if idx < len(captions) else ""
            ArtistTemplatePhoto.objects.create(
                template=template,
                image=file,
                caption=caption[:255],
                order=idx,
            )

        # Also allow cloning media from an existing template if source_template_id is provided?
        # Or handled by ArtistSaveAsTemplateView when cloning from an ArtistEntry.
        output = ArtistTemplateSerializer(template, context={"request": request}).data
        return Response(output, status=status.HTTP_201_CREATED)


class ArtistTemplateDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return (
            ArtistTemplate.objects.filter(created_by=self.request.user)
            .prefetch_related("photos", "infographics")
        )

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return ArtistTemplateCreateUpdateSerializer
        return ArtistTemplateSerializer

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        template = serializer.save()

        _apply_media_updates(
            request,
            template,
            parent_kwarg="template",
            photo_model=ArtistTemplatePhoto,
            infographic_model=ArtistTemplateInfographic,
        )

        output = ArtistTemplateSerializer(template, context={"request": request}).data
        return Response(output, status=status.HTTP_200_OK)


class ArtistSaveAsTemplateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk: str):
        entry = get_artist_by_pk_or_slug(
            pk,
            queryset=ArtistEntry.objects.select_related("convention").prefetch_related(
                "photos", "infographics"
            ),
        )
        if not request.user.is_staff:
            if (
                entry.unmount_entry
                or entry.convention.unmount_artist_alley
                or ArtistAlleySetting.get_settings().unmount_all_artist_alley
            ):
                raise Http404

        if ArtistTemplate.objects.filter(created_by=request.user).count() >= MAX_TEMPLATES_PER_USER:
            raise ValidationError(
                {
                    "template_name": (
                        f"You can save a maximum of {MAX_TEMPLATES_PER_USER} templates."
                    )
                }
            )

        raw_name = (request.data.get("template_name") or "").strip()
        if len(raw_name) > 40:
            raise ValidationError(
                {"template_name": "Template name must be 40 characters or fewer."}
            )
        template_name = (raw_name or entry.name)[:40]

        template = ArtistTemplate.objects.create(
            created_by=request.user,
            template_name=template_name,
            name=entry.name,
            description=entry.description,
            tags=list(entry.tags or []),
            social_links=dict(entry.social_links or {}),
            cover_layout=entry.cover_layout,
        )

        _clone_cover_and_media(
            entry.cover_image,
            entry.infographics.all().order_by("order", "id"),
            entry.photos.all().order_by("order", "id"),
            template,
            parent_kwarg="template",
            infographic_model=ArtistTemplateInfographic,
            photo_model=ArtistTemplatePhoto,
        )

        output = ArtistTemplateSerializer(template, context={"request": request}).data
        return Response(output, status=status.HTTP_201_CREATED)
