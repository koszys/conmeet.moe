from datetime import timedelta

from config.pagination import StandardResultsSetPagination, empty_paginated_response
from config.utils import get_object_by_pk_or_slug, parse_int_id_list
from config.validators import validate_uploaded_images
from conventions.models import Convention
from django.db import transaction
from django.db.models import Count, Q
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    AlbumFavorite,
    AlbumLike,
    Going,
    Meetup,
    MeetupAlbum,
    MeetupDeletionRequest,
    MeetupPhoto,
    MeetupSetting,
    PhotoLike,
    SavedMeetup,
)
from .permissions import IsAuthorOrReadOnly
from .serializers import (
    MeetupAlbumCreateUpdateSerializer,
    MeetupAlbumDetailSerializer,
    MeetupAlbumListSerializer,
    MeetupCreateSerializer,
    MeetupDeletionRequestSerializer,
    MeetupDetailSerializer,
    MeetupListSerializer,
    MeetupSettingSerializer,
    MeetupUpdateSerializer,
)


class ConventionMeetupListCreateView(generics.ListCreateAPIView):
    pagination_class = StandardResultsSetPagination

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return MeetupCreateSerializer
        return MeetupListSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        user = self.request.user
        if user and user.is_authenticated:
            # Pre-cache user's saved and going meetup IDs for this convention to prevent N+1 queries
            slug = self.kwargs.get("slug")
            context["saved_meetups_set"] = set(
                SavedMeetup.objects.filter(user=user, meetup__convention__slug=slug).values_list(
                    "meetup_id", flat=True
                )
            )
            context["going_meetups_set"] = set(
                Going.objects.filter(user=user, meetup__convention__slug=slug).values_list(
                    "meetup_id", flat=True
                )
            )
        return context

    def get_queryset(self):
        slug = self.kwargs.get("slug")
        convention = get_object_or_404(Convention, slug=slug)

        qs = (
            Meetup.objects.filter(convention=convention)
            .select_related("convention", "created_by")
            .annotate(
                _going_count=Count("going", distinct=True),
                _save_count=Count("saved_by", distinct=True),
            )
            .order_by("starts_at", "name")
        )

        date_param = self.request.query_params.get("date")
        if date_param:
            qs = qs.filter(starts_at__date=date_param)

        official_param = self.request.query_params.get("official")
        if official_param is not None:
            if official_param.lower() in ("true", "1"):
                qs = qs.filter(is_official=True)
            elif official_param.lower() in ("false", "0"):
                qs = qs.filter(is_official=False)

        q_param = self.request.query_params.get("q")
        if q_param:
            query = q_param.strip()
            qs = qs.filter(
                Q(name__icontains=query)
                | Q(location__icontains=query)
                | Q(description__icontains=query)
            )

        saved_param = self.request.query_params.get("saved")
        user = self.request.user
        if saved_param and saved_param.lower() in ("true", "1") and user.is_authenticated:
            saved_ids = SavedMeetup.objects.filter(
                user=user, meetup__convention=convention
            ).values_list("meetup_id", flat=True)
            qs = qs.filter(id__in=saved_ids)

        return qs

    def perform_create(self, serializer):
        slug = self.kwargs.get("slug")
        convention = get_object_or_404(Convention, slug=slug)
        if timezone.now().date() > convention.ends_at + timedelta(days=7):
            if not (self.request.user.is_staff or getattr(self.request.user, "role", None) == "admin"):
                raise PermissionDenied(
                    "Meetups cannot be created more than one week after the convention has ended."
                )
        serializer.save(convention=convention, created_by=self.request.user)


def get_meetup_by_pk_or_slug(lookup: str | int, queryset=None) -> Meetup:
    """Resolve a Meetup by numeric ID or slug with 404 fallback."""
    if queryset is None:
        queryset = Meetup.objects.all()
    return get_object_by_pk_or_slug(lookup, queryset, label="Meetup")


class MeetupDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthorOrReadOnly]
    queryset = Meetup.objects.select_related("convention", "created_by").annotate(
        _going_count=Count("going", distinct=True),
        _save_count=Count("saved_by", distinct=True),
    )

    def get_object(self):
        lookup = self.kwargs.get("pk")
        queryset = self.filter_queryset(self.get_queryset())
        obj = get_meetup_by_pk_or_slug(lookup, queryset=queryset)
        self.check_object_permissions(self.request, obj)
        return obj

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return MeetupUpdateSerializer
        return MeetupDetailSerializer

    def _check_convention_lock(self, instance: Meetup, action: str) -> None:
        if instance.convention and timezone.now().date() > instance.convention.ends_at + timedelta(days=7):
            if not (self.request.user.is_staff or getattr(self.request.user, "role", None) == "admin"):
                raise PermissionDenied(
                    f"Meetups cannot be {action} more than one week after the convention has ended."
                )

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        self._check_convention_lock(instance, "edited")
        return super().update(request, *args, **kwargs)

    def perform_destroy(self, instance):
        if not (
            self.request.user.is_staff
            or getattr(self.request.user, "role", None) == "admin"
        ):
            raise PermissionDenied(
                "Meetups cannot be deleted directly. Please submit a deletion request."
            )
        self._check_convention_lock(instance, "deleted")
        instance.delete()


class MeetupDeletionRequestCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: str | int):
        meetup = get_meetup_by_pk_or_slug(
            pk, queryset=Meetup.objects.select_related("convention")
        )
        is_admin = bool(
            request.user.is_staff or getattr(request.user, "role", None) == "admin"
        )
        if meetup.created_by_id != request.user.id and not is_admin:
            raise PermissionDenied("Only the meetup creator can request deletion.")

        if (
            meetup.convention
            and timezone.now().date() > meetup.convention.ends_at + timedelta(days=7)
            and not is_admin
        ):
            raise PermissionDenied(
                "Meetup deletion requests cannot be submitted more than one week after the convention has ended."
            )

        if MeetupDeletionRequest.objects.filter(
            meetup=meetup, status=MeetupDeletionRequest.STATUS_PENDING
        ).exists():
            raise ValidationError(
                {"detail": "A deletion request for this meetup is already pending review."}
            )

        serializer = MeetupDeletionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(
            meetup=meetup,
            meetup_name=meetup.name,
            convention_name=meetup.convention.name if meetup.convention else "",
            requested_by=request.user,
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MeetupSaveToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: str | int):
        meetup = get_meetup_by_pk_or_slug(pk)
        saved_obj = SavedMeetup.objects.filter(user=request.user, meetup=meetup).first()

        if saved_obj:
            saved_obj.delete()
            is_saved = False
        else:
            SavedMeetup.objects.create(user=request.user, meetup=meetup)
            is_saved = True

        save_count = meetup.saved_by.count()
        return Response(
            {"is_saved": is_saved, "save_count": save_count},
            status=status.HTTP_200_OK,
        )


class MeetupGoingToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: str | int):
        meetup = get_meetup_by_pk_or_slug(pk)
        going_obj = Going.objects.filter(user=request.user, meetup=meetup).first()

        if going_obj:
            going_obj.delete()
            is_going = False
        else:
            Going.objects.create(user=request.user, meetup=meetup)
            is_going = True

        going_count = meetup.going.count()
        return Response(
            {"is_going": is_going, "going_count": going_count},
            status=status.HTTP_200_OK,
        )


class MeetupSettingsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings = MeetupSetting.get_settings()
        serializer = MeetupSettingSerializer(settings)
        return Response(serializer.data)


class MeetupAlbumListCreateView(generics.ListCreateAPIView):
    pagination_class = StandardResultsSetPagination

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request, *args, **kwargs):
        meetup = self.get_meetup()
        settings = MeetupSetting.get_settings()
        if settings.unmount_all_albums or meetup.unmount_albums:
            return empty_paginated_response()
        return super().get(request, *args, **kwargs)

    def get_serializer_class(self):
        if self.request.method == "POST":
            return MeetupAlbumCreateUpdateSerializer
        return MeetupAlbumListSerializer

    def get_meetup(self) -> Meetup:
        if not hasattr(self, "_cached_meetup"):
            lookup = self.kwargs.get("meetup_id")
            self._cached_meetup = get_meetup_by_pk_or_slug(lookup)
        return self._cached_meetup

    def get_serializer_context(self):
        context = super().get_serializer_context()
        user = self.request.user
        if user and user.is_authenticated:
            meetup = self.get_meetup()
            context["liked_albums_set"] = set(
                AlbumLike.objects.filter(user=user, album__meetup=meetup).values_list(
                    "album_id", flat=True
                )
            )
            context["favorite_albums_set"] = set(
                AlbumFavorite.objects.filter(user=user, album__meetup=meetup).values_list(
                    "album_id", flat=True
                )
            )
        return context

    def get_queryset(self):
        meetup = self.get_meetup()
        qs = (
            MeetupAlbum.objects.filter(meetup=meetup)
            .select_related("meetup", "created_by", "cover_photo")
            .prefetch_related("photos")
        )

        user = self.request.user
        if not user or not user.is_staff:
            qs = qs.filter(unmount_album=False)

        sort_param = self.request.query_params.get("sort", "all")
        saved_param = self.request.query_params.get("saved")

        if sort_param == "saved" or (saved_param and saved_param.lower() in ("true", "1")):
            qs = qs.filter(favorites__user=user) if user.is_authenticated else qs.none()

        if sort_param == "popular":
            qs = qs.order_by("-likes_count", "-created_at")
        elif sort_param == "photos":
            qs = qs.order_by("-photos_count", "-created_at")
        else:
            qs = qs.order_by("-created_at")

        return qs

    def perform_create(self, serializer):
        meetup = self.get_meetup()
        settings = MeetupSetting.get_settings()
        if settings.unmount_all_albums:
            raise PermissionDenied("Photo albums are disabled sitewide.")
        if meetup.unmount_albums:
            raise PermissionDenied("Photo albums are disabled for this meetup.")

        photos = self.request.FILES.getlist("photos")

        if len(photos) > 30:
            raise ValidationError({"photos": "You can upload a maximum of 30 photos per album."})

        validate_uploaded_images(photos, field_name="photos")

        album = serializer.save(meetup=meetup, created_by=self.request.user)

        first_photo = None
        for idx, file in enumerate(photos):
            photo = MeetupPhoto.objects.create(album=album, image=file, order=idx)
            if first_photo is None:
                first_photo = photo

        album.photos_count = len(photos)
        if first_photo:
            album.cover_photo = first_photo
        album.save(update_fields=["photos_count", "cover_photo"])


class AlbumDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAuthorOrReadOnly]

    def get_queryset(self):
        qs = MeetupAlbum.objects.select_related("meetup", "created_by", "cover_photo")
        if self.request.method in permissions.SAFE_METHODS:
            qs = qs.prefetch_related("photos")
        user = self.request.user
        if not user or not user.is_staff:
            settings = MeetupSetting.get_settings()
            if settings.unmount_all_albums:
                return qs.none()
            qs = qs.filter(unmount_album=False, meetup__unmount_albums=False)
        return qs

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return MeetupAlbumCreateUpdateSerializer
        return MeetupAlbumDetailSerializer

    @transaction.atomic
    def perform_update(self, serializer):
        album = serializer.save()

        # Handle deletion of photos
        delete_ids = parse_int_id_list(self.request.data.get("delete_photo_ids"))
        if delete_ids:
            MeetupPhoto.objects.filter(album=album, id__in=delete_ids).delete()

        # Handle appending new photos
        new_photos = self.request.FILES.getlist("photos")
        current_count = album.photos.count()
        if new_photos:
            if current_count + len(new_photos) > 30:
                raise ValidationError(
                    {
                        "photos": (
                            f"Max 30 photos allowed. Current: {current_count}, "
                            f"adding: {len(new_photos)}."
                        )
                    }
                )
            validate_uploaded_images(new_photos, field_name="photos")
            for idx, file in enumerate(new_photos):
                MeetupPhoto.objects.create(album=album, image=file, order=current_count + idx)

        album.photos_count = album.photos.count()
        if album.photos_count == 0:
            raise ValidationError({"photos": "An album must have at least 1 photo."})

        if (
            album.cover_photo_id
            and not MeetupPhoto.objects.filter(id=album.cover_photo_id).exists()
        ) or (not album.cover_photo and album.photos_count > 0):
            album.cover_photo = album.photos.first()

        album.save(update_fields=["photos_count", "cover_photo"])


class AlbumLikeToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        album = get_object_or_404(MeetupAlbum, pk=pk)
        if not request.user.is_staff:
            if album.unmount_album or album.meetup.unmount_albums or MeetupSetting.get_settings().unmount_all_albums:
                raise Http404

        like_obj = AlbumLike.objects.filter(user=request.user, album=album).first()

        if like_obj:
            like_obj.delete()
            is_liked = False
        else:
            AlbumLike.objects.create(user=request.user, album=album)
            is_liked = True

        likes_count = album.likes.count()
        album.likes_count = likes_count
        album.save(update_fields=["likes_count"])

        return Response(
            {"is_liked": is_liked, "likes_count": likes_count},
            status=status.HTTP_200_OK,
        )


class AlbumFavoriteToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        album = get_object_or_404(MeetupAlbum, pk=pk)
        if not request.user.is_staff:
            if album.unmount_album or album.meetup.unmount_albums or MeetupSetting.get_settings().unmount_all_albums:
                raise Http404

        fav_obj = AlbumFavorite.objects.filter(user=request.user, album=album).first()

        if fav_obj:
            fav_obj.delete()
            is_favorited = False
        else:
            AlbumFavorite.objects.create(user=request.user, album=album)
            is_favorited = True

        favorites_count = album.favorites.count()
        album.favorites_count = favorites_count
        album.save(update_fields=["favorites_count"])

        return Response(
            {"is_favorited": is_favorited, "favorites_count": favorites_count},
            status=status.HTTP_200_OK,
        )


class PhotoLikeToggleView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk: int):
        photo = get_object_or_404(MeetupPhoto.objects.select_related("album__meetup"), pk=pk)
        if not request.user.is_staff:
            album = photo.album
            if album.unmount_album or album.meetup.unmount_albums or MeetupSetting.get_settings().unmount_all_albums:
                raise Http404

        like_obj = PhotoLike.objects.filter(user=request.user, photo=photo).first()

        if like_obj:
            like_obj.delete()
            is_liked = False
        else:
            PhotoLike.objects.create(user=request.user, photo=photo)
            is_liked = True

        likes_count = photo.likes.count()
        photo.likes_count = likes_count
        photo.save(update_fields=["likes_count"])

        return Response(
            {"is_liked": is_liked, "likes_count": likes_count},
            status=status.HTTP_200_OK,
        )

