from config.admin_widgets import R2AdminMediaMixin
from config.utils import render_admin_image_preview
from django.contrib import admin
from django.db.models import Count
from django.http import HttpRequest
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display
from unfold.widgets import SWITCH_CLASSES

from .models import (
    AlbumFavorite,
    AlbumLike,
    Going,
    Meetup,
    MeetupAlbum,
    MeetupCoverPhoto,
    MeetupPhoto,
    MeetupSetting,
    PhotoLike,
    SavedMeetup,
)


class GoingInline(TabularInline):
    model = Going
    extra = 0
    readonly_fields = ("user", "created_at")


class MeetupAlbumInline(TabularInline):
    model = MeetupAlbum
    extra = 0
    fields = ("title", "created_by", "photos_count", "likes_count", "created_at")
    readonly_fields = ("photos_count", "likes_count", "created_at")
    show_change_link = True


@admin.register(MeetupSetting)
class MeetupSettingAdmin(ModelAdmin):
    list_display = ("__str__", "unmount_all_albums", "updated_at")
    list_editable = ("unmount_all_albums",)
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not MeetupSetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Meetup)
class MeetupAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "image_preview",
        "name",
        "slug",
        "convention",
        "starts_at",
        "is_official",
        "unmount_comments",
        "unmount_albums",
        "going_count",
    )
    list_display_links = ("name",)
    list_filter = ("is_official", "unmount_comments", "unmount_albums", "convention")
    search_fields = ("name", "slug", "location", "convention__name")
    list_editable = ("is_official", "unmount_comments", "unmount_albums")
    prepopulated_fields = {"slug": ("name",)}
    inlines = (GoingInline, MeetupAlbumInline)
    fieldsets = (
        (
            None,
            {
                "fields": (
                    "convention",
                    "name",
                    "slug",
                    "location",
                    "starts_at",
                    "ends_at",
                    "is_official",
                    "unmount_comments",
                    "unmount_albums",
                )
            },
        ),
        ("Media", {"fields": ("image", "image_layout", "image_preview")}),
        ("Content", {"fields": ("description",)}),
    )
    readonly_fields = ("image_preview",)

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .select_related("convention")
            .annotate(_going_count=Count("going"))
        )

    @display(description="Going", ordering="_going_count")
    def going_count(self, obj: Meetup) -> int:
        return obj._going_count

    @display(description="Image")
    def image_preview(self, obj: Meetup):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=80)


@admin.register(Going)
class GoingAdmin(ModelAdmin):
    list_display = ("user", "meetup", "created_at")
    search_fields = ("user__username", "meetup__name")


@admin.register(SavedMeetup)
class SavedMeetupAdmin(ModelAdmin):
    list_display = ("user", "meetup", "created_at")
    search_fields = ("user__username", "meetup__name")


class MeetupPhotoInline(TabularInline):
    model = MeetupPhoto
    extra = 0
    fields = ("image_preview", "image", "caption", "order", "likes_count", "created_at")
    readonly_fields = ("image_preview", "likes_count", "created_at")

    @display(description="Preview")
    def image_preview(self, obj: MeetupPhoto):
        if obj.image:
            return format_html(
                '<img src="{}" width="60" height="60" '
                'style="object-fit:cover; border-radius:4px;" />',
                obj.image_thumb.url,
            )
        return "-"


@admin.register(MeetupAlbum)
class MeetupAlbumAdmin(ModelAdmin):
    list_display = (
        "title",
        "meetup",
        "created_by",
        "unmount_comments",
        "unmount_album",
        "photos_count",
        "likes_count",
        "favorites_count",
        "created_at",
    )
    list_editable = ("unmount_comments", "unmount_album")
    list_filter = ("unmount_album", "unmount_comments", "meetup__convention", "meetup")
    search_fields = ("title", "description", "created_by__username", "meetup__name")
    readonly_fields = ("photos_count", "likes_count", "favorites_count", "created_at", "updated_at")
    inlines = (MeetupPhotoInline,)


@admin.register(MeetupPhoto)
class MeetupPhotoAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "id",
        "image_preview",
        "album",
        "album_created_by",
        "album_unmounted",
        "order",
        "likes_count",
        "created_at",
    )
    list_display_links = ("id",)
    list_editable = ("order",)
    list_filter = ("album__unmount_album", "album__meetup__convention", "album__meetup")
    search_fields = ("caption", "album__title", "album__created_by__username")
    readonly_fields = ("image_preview", "album_created_by", "album_unmounted", "likes_count", "created_at")
    ordering = ("-created_at",)

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("album", "album__created_by")

    @display(description="Created By", ordering="album__created_by__username")
    def album_created_by(self, obj: MeetupPhoto):
        return obj.album.created_by if obj.album_id else "—"

    @display(description="Album Unmounted", ordering="album__unmount_album")
    def album_unmounted(self, obj: MeetupPhoto):
        if not obj.album_id:
            return "—"
        is_unmounted = bool(obj.album.unmount_album)
        checked_attr = "checked" if is_unmounted else ""
        initial_input = (
            format_html(
                '<input type="hidden" name="album_unmounted_initial" value="{}" />',
                obj.pk,
            )
            if is_unmounted
            else ""
        )
        return format_html(
            '<label onclick="event.stopPropagation();" class="inline-flex items-center cursor-pointer">'
            '<input type="hidden" name="album_unmounted_present" value="{}" />'
            "{}"
            '<input type="checkbox" name="album_unmounted_ids" value="{}" {} '
            'onclick="event.stopPropagation();" '
            'class="{}" />'
            "</label>",
            obj.pk,
            initial_input,
            obj.pk,
            checked_attr,
            " ".join(SWITCH_CLASSES),
        )

    def changelist_view(self, request: HttpRequest, extra_context=None):
        if request.method == "POST" and "_save" in request.POST:
            present_ids = {
                int(x) for x in request.POST.getlist("album_unmounted_present") if x.isdigit()
            }
            initial_ids = {
                int(x) for x in request.POST.getlist("album_unmounted_initial") if x.isdigit()
            }
            checked_ids = {
                int(x) for x in request.POST.getlist("album_unmounted_ids") if x.isdigit()
            }
            changed_ids = {
                pk for pk in present_ids if (pk in checked_ids) != (pk in initial_ids)
            }
            if changed_ids:
                photos = MeetupPhoto.objects.filter(id__in=changed_ids).select_related("album")
                updated_albums: dict[int, MeetupAlbum] = {}
                for photo in photos:
                    if photo.album_id:
                        album = photo.album
                        album.unmount_album = photo.id in checked_ids
                        updated_albums[album.id] = album
                if updated_albums:
                    MeetupAlbum.objects.bulk_update(
                        list(updated_albums.values()), ["unmount_album"]
                    )
        return super().changelist_view(request, extra_context=extra_context)

    @display(description="Preview")
    def image_preview(self, obj: MeetupPhoto):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(MeetupCoverPhoto)
class MeetupCoverPhotoAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "id",
        "image_preview",
        "name",
        "convention",
        "is_official",
        "unmount_comments",
        "unmount_albums",
        "created_by",
        "created_at",
    )
    list_display_links = ("id", "name")
    list_editable = ("unmount_comments", "unmount_albums")
    list_select_related = ("convention", "created_by")
    list_filter = ("unmount_albums", "unmount_comments", "is_official", "convention", "created_at")
    search_fields = ("name", "convention__name", "created_by__username")
    readonly_fields = ("image_preview", "created_at")
    ordering = ("-created_at",)

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .filter(image__isnull=False)
            .exclude(image="")
        )

    def has_add_permission(self, request):
        return False

    @display(description="Preview")
    def image_preview(self, obj: MeetupCoverPhoto):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(AlbumLike)
class AlbumLikeAdmin(ModelAdmin):
    list_display = ("user", "album", "created_at")
    search_fields = ("user__username", "album__title")


@admin.register(AlbumFavorite)
class AlbumFavoriteAdmin(ModelAdmin):
    list_display = ("user", "album", "created_at")
    search_fields = ("user__username", "album__title")


@admin.register(PhotoLike)
class PhotoLikeAdmin(ModelAdmin):
    list_display = ("user", "photo", "created_at")
    search_fields = ("user__username", "photo__album__title")

