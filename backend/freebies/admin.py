from config.admin_widgets import R2AdminMediaMixin
from config.utils import render_admin_image_preview
from django.contrib import admin
from django.db.models import Count
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from .models import Freebie, FreebiePhoto, FreebieSetting, UserFreebie, Vendor


@admin.register(FreebieSetting)
class FreebieSettingAdmin(ModelAdmin):
    list_display = ("__str__", "unmount_all_freebies", "updated_at")
    list_editable = ("unmount_all_freebies",)
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not FreebieSetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


class FreebieInline(TabularInline):
    model = Freebie
    extra = 0
    fields = ("name", "convention", "location", "created_at")
    readonly_fields = ("created_at",)
    show_change_link = True


@admin.register(Vendor)
class VendorAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = ("name", "website_url", "freebie_count", "created_at")
    search_fields = ("name", "description")
    inlines = [FreebieInline]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(_freebie_count=Count("freebies"))

    @display(description="Freebies", ordering="_freebie_count")
    def freebie_count(self, obj) -> int:
        return getattr(obj, "_freebie_count", obj.freebies.count())


@admin.register(Freebie)
class FreebieAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "image_preview",
        "name",
        "vendor",
        "convention",
        "location",
        "unmount_freebie",
        "created_by",
        "created_at",
    )
    list_display_links = ("name",)
    list_editable = ("unmount_freebie",)
    list_select_related = ("vendor", "convention", "created_by")
    list_filter = ("unmount_freebie", "convention", "vendor", "created_at")
    search_fields = ("name", "description", "requirements", "location", "vendor__name")
    raw_id_fields = ("created_by",)
    readonly_fields = ("image_preview",)

    @display(description="Preview")
    def image_preview(self, obj: Freebie):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=80)


@admin.register(FreebiePhoto)
class FreebiePhotoAdmin(R2AdminMediaMixin, ModelAdmin):
    list_display = (
        "id",
        "image_preview",
        "name",
        "vendor",
        "convention",
        "unmount_freebie",
        "created_by",
        "created_at",
    )
    list_display_links = ("id", "name")
    list_editable = ("unmount_freebie",)
    list_select_related = ("vendor", "convention", "created_by")
    list_filter = ("unmount_freebie", "convention", "vendor", "created_at")
    search_fields = ("name", "vendor__name", "created_by__username")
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
    def image_preview(self, obj: FreebiePhoto):
        return render_admin_image_preview(obj.image, obj.image_thumb, size=100)


@admin.register(UserFreebie)
class UserFreebieAdmin(ModelAdmin):
    list_display = ("user", "freebie", "claimed", "claimed_at", "created_at")
    list_select_related = ("user", "freebie")
    list_filter = ("claimed", "created_at")
    search_fields = ("user__username", "user__display_name", "user__email", "freebie__name")
    raw_id_fields = ("user", "freebie")
