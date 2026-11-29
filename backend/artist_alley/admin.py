from config.admin_widgets import R2AdminMediaMixin
from config.utils import render_admin_image_preview
from django.contrib import admin
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from .models import (
    ArtistAlleySetting,
    ArtistEntry,
    ArtistFavorite,
    ArtistInfographic,
    ArtistPhoto,
)


class ArtistPhotoInline(R2AdminMediaMixin, TabularInline):
    model = ArtistPhoto
    extra = 0
    fields = ("image", "image_preview", "caption", "order", "created_at")
    readonly_fields = ("image_preview", "created_at")

    @display(description="Preview")
    def image_preview(self, obj: ArtistPhoto):
        if obj.image:
            try:
                url = obj.image_thumb.url
            except Exception:
                url = obj.image.url
            return format_html(
                '<img src="{}" style="max-height:60px;border-radius:4px;" />',
                url,
            )
        return "—"


class ArtistInfographicInline(R2AdminMediaMixin, TabularInline):
    model = ArtistInfographic
    extra = 0
    fields = ("image", "image_preview", "order", "created_at")
    readonly_fields = ("image_preview", "created_at")

    @display(description="Preview")
    def image_preview(self, obj: ArtistInfographic):
        if obj.image:
            try:
                url = obj.image_thumb.url
            except Exception:
                url = obj.image.url
            return format_html(
                '<img src="{}" style="max-height:60px;border-radius:4px;" />',
                url,
            )
        return "—"


@admin.register(ArtistAlleySetting)
class ArtistAlleySettingAdmin(ModelAdmin):
    list_display = ("__str__", "unmount_all_artist_alley", "updated_at")
    list_editable = ("unmount_all_artist_alley",)
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not ArtistAlleySetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(ArtistEntry)
class ArtistEntryAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "cover_preview",
        "name",
        "table_number",
        "location",
        "convention",
        "created_by",
        "photos_count",
        "favorites_count",
        "unmount_comments",
        "unmount_entry",
        "created_at",
    )
    list_display_links = ("name",)
    list_filter = ("convention", "unmount_comments", "unmount_entry")
    search_fields = ("name", "table_number", "location", "description", "convention__name")
    list_editable = ("unmount_comments", "unmount_entry")
    inlines = (ArtistInfographicInline, ArtistPhotoInline)
    readonly_fields = ("cover_preview", "photos_count", "favorites_count", "created_at", "updated_at")

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("convention", "created_by")

    @display(description="Cover")
    def cover_preview(self, obj: ArtistEntry):
        return render_admin_image_preview(obj.cover_image, obj.cover_image_thumb, size=80)


@admin.register(ArtistPhoto)
class ArtistPhotoAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = ("id", "image_preview", "artist", "caption", "order", "created_at")
    list_filter = ("artist__convention",)
    search_fields = ("caption", "artist__name")
    readonly_fields = ("image_preview", "created_at")
    ordering = ("-created_at",)

    @display(description="Preview")
    def image_preview(self, obj: ArtistPhoto):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(ArtistInfographic)
class ArtistInfographicAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = ("id", "image_preview", "artist", "order", "created_at")
    list_filter = ("artist__convention",)
    search_fields = ("artist__name",)
    readonly_fields = ("image_preview", "created_at")
    ordering = ("-created_at",)

    @display(description="Preview")
    def image_preview(self, obj: ArtistInfographic):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(ArtistFavorite)
class ArtistFavoriteAdmin(ModelAdmin):
    list_display = ("user", "artist", "created_at")
    search_fields = ("user__username", "artist__name")
    readonly_fields = ("created_at",)
