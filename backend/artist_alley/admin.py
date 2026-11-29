from config.admin_widgets import R2AdminMediaMixin
from config.utils import (
    apply_admin_related_toggle,
    render_admin_image_preview,
    render_admin_toggle_checkbox,
)
from django.contrib import admin
from django.http import HttpRequest
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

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


class _ArtistMediaAdminMixin(R2AdminMediaMixin, ModelAdmin):
    list_display_links = ("id",)
    list_editable = ("order",)
    ordering = ("-created_at",)

    def get_queryset(self, request):
        return super().get_queryset(request).select_related("artist")

    @display(description="Entry Unmounted", ordering="artist__unmount_entry")
    def entry_unmounted(self, obj):
        if not obj.artist_id:
            return "—"
        return render_admin_toggle_checkbox(
            obj.pk,
            bool(obj.artist.unmount_entry),
            field_prefix="entry_unmounted",
        )

    def changelist_view(self, request: HttpRequest, extra_context=None):
        apply_admin_related_toggle(
            request,
            self.model.objects,
            field_prefix="entry_unmounted",
            related_attr="artist",
            target_field="unmount_entry",
        )
        return super().changelist_view(request, extra_context=extra_context)

    @display(description="Preview")
    def image_preview(self, obj):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(ArtistPhoto)
class ArtistPhotoAdmin(_ArtistMediaAdminMixin):
    list_display = (
        "id",
        "image_preview",
        "artist",
        "entry_unmounted",
        "short_caption",
        "order",
        "created_at",
    )
    list_filter = ("artist__unmount_entry", "artist__convention")
    search_fields = ("caption", "artist__name")
    readonly_fields = ("image_preview", "entry_unmounted", "created_at")

    @display(description="Caption", ordering="caption")
    def short_caption(self, obj: ArtistPhoto):
        if not obj.caption:
            return "—"
        return format_html(
            '<span title="{}" style="display:inline-block;max-width:180px;'
            'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle;">'
            "{}</span>",
            obj.caption,
            obj.caption,
        )


@admin.register(ArtistInfographic)
class ArtistInfographicAdmin(_ArtistMediaAdminMixin):
    list_display = (
        "id",
        "image_preview",
        "artist",
        "entry_unmounted",
        "order",
        "created_at",
    )
    list_filter = ("artist__unmount_entry", "artist__convention")
    search_fields = ("artist__name",)
    readonly_fields = ("image_preview", "entry_unmounted", "created_at")


@admin.register(ArtistFavorite)
class ArtistFavoriteAdmin(ModelAdmin):
    list_display = ("user", "artist", "created_at")
    search_fields = ("user__username", "artist__name")
    readonly_fields = ("created_at",)


class ArtistTemplatePhotoInline(R2AdminMediaMixin, TabularInline):
    model = ArtistTemplatePhoto
    extra = 0
    fields = ("image", "image_preview", "caption", "order", "created_at")
    readonly_fields = ("image_preview", "created_at")

    @display(description="Preview")
    def image_preview(self, obj: ArtistTemplatePhoto):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=60)


class ArtistTemplateInfographicInline(R2AdminMediaMixin, TabularInline):
    model = ArtistTemplateInfographic
    extra = 0
    fields = ("image", "image_preview", "order", "created_at")
    readonly_fields = ("image_preview", "created_at")

    @display(description="Preview")
    def image_preview(self, obj: ArtistTemplateInfographic):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=60)


@admin.register(ArtistTemplate)
class ArtistTemplateAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "cover_preview",
        "template_name",
        "name",
        "created_by",
        "cover_layout",
        "created_at",
        "updated_at",
    )
    list_display_links = ("template_name",)
    list_select_related = ("created_by",)
    search_fields = ("template_name", "name", "created_by__username")
    readonly_fields = ("cover_preview", "created_at", "updated_at")
    inlines = (ArtistTemplateInfographicInline, ArtistTemplatePhotoInline)

    @display(description="Cover")
    def cover_preview(self, obj: ArtistTemplate):
        return render_admin_image_preview(obj.cover_image, obj.cover_image_thumb, size=80)
