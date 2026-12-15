from artist_alley.models import ArtistAlleySetting, ArtistEntry
from artist_alley.views import get_artist_by_pk_or_slug
from django.http import Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from meetups.models import MeetupAlbum
from meetups.views import get_meetup_by_pk_or_slug
from notifications.services import notify_comment_created
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Comment, CommentSetting
from .serializers import (
    CommentCreateSerializer,
    CommentSerializer,
    CommentSettingSerializer,
)


def _has_active_descendants(
    comment_id: int, replies_by_parent: dict[int, list[Comment]]
) -> bool:
    for child in replies_by_parent.get(comment_id, []):
        if not child.is_deleted or _has_active_descendants(child.id, replies_by_parent):
            return True
    return False


def _build_comment_tree(
    comments_qs,
) -> tuple[list[Comment], dict[int, list[Comment]]]:
    raw_replies: dict[int, list[Comment]] = {}
    top_level: list[Comment] = []
    for c in comments_qs:
        if c.parent_id is not None:
            raw_replies.setdefault(c.parent_id, []).append(c)
        else:
            top_level.append(c)

    filtered_replies: dict[int, list[Comment]] = {}
    for parent_id, children in raw_replies.items():
        kept = [
            c
            for c in children
            if not c.is_deleted or _has_active_descendants(c.id, raw_replies)
        ]
        if kept:
            filtered_replies[parent_id] = kept

    visible_top_level = [
        c
        for c in top_level
        if not c.is_deleted or _has_active_descendants(c.id, raw_replies)
    ]

    return visible_top_level, filtered_replies


class CommentSettingsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        settings = CommentSetting.get_settings()
        serializer = CommentSettingSerializer(settings)
        return Response(serializer.data)


class MeetupCommentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request, meetup_id):
        meetup = get_meetup_by_pk_or_slug(meetup_id)
        settings = CommentSetting.get_settings()
        if (
            settings.unmount_all_comment_sections
            or settings.unmount_all_meetup_comments
            or meetup.unmount_comments
        ):
            return Response([])

        comments_qs = (
            Comment.objects.filter(meetup=meetup)
            .select_related("author", "parent__author")
            .order_by("created_at", "id")
        )

        visible_top_level, replies_by_parent = _build_comment_tree(comments_qs)

        context = {
            "request": request,
            "meetup": meetup,
            "replies_by_parent": replies_by_parent,
        }
        serializer = CommentSerializer(visible_top_level, many=True, context=context)
        return Response(serializer.data)

    def post(self, request, meetup_id):
        meetup = get_meetup_by_pk_or_slug(meetup_id)
        settings = CommentSetting.get_settings()
        if settings.unmount_all_comment_sections:
            return Response(
                {"detail": "Comments are disabled sitewide."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if settings.unmount_all_meetup_comments or meetup.unmount_comments:
            return Response(
                {"detail": "Comments are disabled for this meetup."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = CommentCreateSerializer(
            data=request.data,
            context={"request": request, "meetup": meetup},
        )
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(author=request.user, meetup=meetup)
        notify_comment_created(comment)
        output_serializer = CommentSerializer(
            comment,
            context={"request": request, "meetup": meetup, "replies_by_parent": {}},
        )
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)


class AlbumCommentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get(self, request, album_id):
        album = get_object_or_404(MeetupAlbum.objects.select_related("meetup"), pk=album_id)
        if not request.user.is_staff and (album.unmount_album or album.meetup.unmount_albums):
            raise Http404

        settings = CommentSetting.get_settings()
        if (
            settings.unmount_all_comment_sections
            or settings.unmount_all_album_comments
            or album.unmount_comments
        ):
            return Response([])

        comments_qs = (
            Comment.objects.filter(album=album)
            .select_related("author", "parent__author")
            .order_by("created_at", "id")
        )

        visible_top_level, replies_by_parent = _build_comment_tree(comments_qs)

        context = {
            "request": request,
            "album": album,
            "replies_by_parent": replies_by_parent,
        }
        serializer = CommentSerializer(visible_top_level, many=True, context=context)
        return Response(serializer.data)

    def post(self, request, album_id):
        album = get_object_or_404(
            MeetupAlbum.objects.select_related("meetup__convention"), pk=album_id
        )
        if not request.user.is_staff and (album.unmount_album or album.meetup.unmount_albums):
            raise Http404

        settings = CommentSetting.get_settings()
        if settings.unmount_all_comment_sections:
            return Response(
                {"detail": "Comments are disabled sitewide."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if settings.unmount_all_album_comments or album.unmount_comments:
            return Response(
                {"detail": "Comments are disabled for this album."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = CommentCreateSerializer(
            data=request.data,
            context={"request": request, "album": album},
        )
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(author=request.user, album=album)
        notify_comment_created(comment)
        output_serializer = CommentSerializer(
            comment,
            context={"request": request, "album": album, "replies_by_parent": {}},
        )
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)


class ArtistCommentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def _get_artist(self, request, artist_id) -> ArtistEntry:
        artist = get_artist_by_pk_or_slug(
            artist_id,
            queryset=ArtistEntry.objects.select_related("convention"),
        )
        if not request.user.is_staff and (
            artist.unmount_entry
            or artist.convention.unmount_artist_alley
            or ArtistAlleySetting.get_settings().unmount_all_artist_alley
        ):
            raise Http404
        return artist

    def get(self, request, artist_id):
        artist = self._get_artist(request, artist_id)

        settings = CommentSetting.get_settings()
        if (
            settings.unmount_all_comment_sections
            or settings.unmount_all_artist_comments
            or artist.unmount_comments
        ):
            return Response([])

        comments_qs = (
            Comment.objects.filter(artist=artist)
            .select_related("author", "parent__author")
            .order_by("created_at", "id")
        )

        visible_top_level, replies_by_parent = _build_comment_tree(comments_qs)

        context = {
            "request": request,
            "artist": artist,
            "replies_by_parent": replies_by_parent,
        }
        serializer = CommentSerializer(visible_top_level, many=True, context=context)
        return Response(serializer.data)

    def post(self, request, artist_id):
        artist = self._get_artist(request, artist_id)

        settings = CommentSetting.get_settings()
        if settings.unmount_all_comment_sections:
            return Response(
                {"detail": "Comments are disabled sitewide."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if settings.unmount_all_artist_comments or artist.unmount_comments:
            return Response(
                {"detail": "Comments are disabled for this artist entry."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = CommentCreateSerializer(
            data=request.data,
            context={"request": request, "artist": artist},
        )
        serializer.is_valid(raise_exception=True)
        comment = serializer.save(author=request.user, artist=artist)
        notify_comment_created(comment)
        output_serializer = CommentSerializer(
            comment,
            context={"request": request, "artist": artist, "replies_by_parent": {}},
        )
        return Response(output_serializer.data, status=status.HTTP_201_CREATED)


class CommentDeleteView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["delete", "head", "options"]

    def delete(self, request, pk: int):
        comment = get_object_or_404(Comment, pk=pk)
        is_owner = comment.author_id == request.user.id
        is_staff_or_admin = (
            request.user.is_staff or getattr(request.user, "role", None) == "admin"
        )
        if not is_owner and not is_staff_or_admin:
            return Response(
                {"detail": "You do not have permission to delete this comment."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not comment.is_deleted:
            comment.deleted_at = timezone.now()
            comment.save(update_fields=["deleted_at", "updated_at"])

        return Response(status=status.HTTP_204_NO_CONTENT)


class CommentThreadView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk: int):
        comment = get_object_or_404(
            Comment.objects.select_related(
                "author",
                "parent__author",
                "meetup__convention",
                "album__meetup__convention",
                "artist__convention",
            ),
            pk=pk,
        )

        settings = CommentSetting.get_settings()
        if not request.user.is_staff and settings.unmount_all_comment_sections:
            raise Http404

        context: dict = {"request": request}
        if comment.meetup_id is not None:
            meetup = comment.meetup
            if not request.user.is_staff and (
                meetup.unmount_comments or settings.unmount_all_meetup_comments
            ):
                raise Http404
            target_type = "meetup"
            target_id = meetup.slug or str(meetup.pk)
            back_url = f"/conventions/{meetup.convention.slug}/meetups/{target_id}"
            comments_qs = Comment.objects.filter(meetup=meetup)
            context["meetup"] = meetup
        elif comment.album_id is not None:
            album = comment.album
            meetup = album.meetup
            if not request.user.is_staff and (
                album.unmount_album
                or meetup.unmount_albums
                or album.unmount_comments
                or settings.unmount_all_album_comments
            ):
                raise Http404
            target_type = "album"
            target_id = str(album.pk)
            meetup_slug_or_id = meetup.slug or str(meetup.pk)
            back_url = (
                f"/conventions/{meetup.convention.slug}/meetups/{meetup_slug_or_id}/gallery/{album.pk}"
            )
            comments_qs = Comment.objects.filter(album=album)
            context["album"] = album
        elif comment.artist_id is not None:
            artist = comment.artist
            if not request.user.is_staff and (
                artist.unmount_entry
                or artist.convention.unmount_artist_alley
                or ArtistAlleySetting.get_settings().unmount_all_artist_alley
                or artist.unmount_comments
                or settings.unmount_all_artist_comments
            ):
                raise Http404
            target_type = "artist"
            target_id = artist.slug or str(artist.pk)
            back_url = f"/conventions/{artist.convention.slug}/artist-alley/{target_id}"
            comments_qs = Comment.objects.filter(artist=artist)
            context["artist"] = artist
        else:
            raise Http404

        comments_qs = comments_qs.select_related("author", "parent__author").order_by(
            "created_at", "id"
        )
        _, replies_by_parent = _build_comment_tree(comments_qs)
        if comment.is_deleted and not _has_active_descendants(comment.id, replies_by_parent):
            raise Http404

        context["replies_by_parent"] = replies_by_parent
        serializer = CommentSerializer(comment, context=context)
        return Response(
            {
                "target_type": target_type,
                "target_id": target_id,
                "back_url": back_url,
                "comment": serializer.data,
            }
        )
