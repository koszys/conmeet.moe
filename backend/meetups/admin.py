from config.admin_widgets import R2AdminMediaMixin
from config.utils import (
    apply_admin_related_toggle,
    render_admin_image_preview,
    render_admin_toggle_checkbox,
)
from django.contrib import admin, messages
from django.db import transaction
from django.db.models import Count
from django.http import HttpRequest, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.utils.html import format_html
from notifications.services import notify_meetup_deletion_status
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import action, display

from .models import (
    AlbumFavorite,
    AlbumLike,
    Going,
    Meetup,
    MeetupAlbum,
    MeetupCoverPhoto,
    MeetupDeletionRequest,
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
        return render_admin_toggle_checkbox(
            obj.pk,
            bool(obj.album.unmount_album),
            field_prefix="album_unmounted",
        )

    def changelist_view(self, request: HttpRequest, extra_context=None):
        apply_admin_related_toggle(
            request,
            MeetupPhoto.objects,
            field_prefix="album_unmounted",
            related_attr="album",
            target_field="unmount_album",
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


@admin.register(MeetupDeletionRequest)
class MeetupDeletionRequestAdmin(ModelAdmin):
    list_display = (
        "meetup_link",
        "convention_name",
        "requested_by",
        "reason",
        "status_badge",
        "created_at",
    )
    list_filter = ("status", "created_at")
    search_fields = ("meetup_name", "convention_name", "reason", "requested_by__username")
    readonly_fields = (
        "meetup",
        "meetup_name",
        "convention_name",
        "requested_by",
        "reason",
        "reviewed_by",
        "created_at",
        "updated_at",
    )
    fieldsets = (
        (
            None,
            {
                "fields": (
                    "status",
                    "meetup",
                    "meetup_name",
                    "convention_name",
                    "requested_by",
                    "reason",
                )
            },
        ),
        (
            "Admin Review",
            {"fields": ("reviewed_by", "admin_notes", "created_at", "updated_at")},
        ),
    )
    actions = ("approve_and_delete_selected", "reject_selected")
    actions_detail = ("approve_and_delete_action", "reject_action")

    @display(description="Meetup")
    def meetup_link(self, obj: MeetupDeletionRequest):
        if obj.meetup:
            url = reverse("admin:meetups_meetup_change", args=[obj.meetup.id])
            return format_html('<a href="{}" class="font-bold underline">{}</a>', url, obj.meetup_name)
        return f"{obj.meetup_name} (Deleted)"

    @display(description="Status")
    def status_badge(self, obj: MeetupDeletionRequest):
        colors = {
            "pending": "background-color: #fef08a; color: #854d0e;",
            "approved": "background-color: #bbf7d0; color: #166534;",
            "rejected": "background-color: #fecaca; color: #991b1b;",
        }
        style = colors.get(obj.status, "")
        return format_html(
            '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
            'font-size: 11px; text-transform: uppercase; {}">{}</span>',
            style,
            obj.get_status_display(),
        )

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if change and "status" in getattr(form, "changed_data", []):
            if obj.status == MeetupDeletionRequest.STATUS_APPROVED:
                notify_meetup_deletion_status(
                    obj, approved=True, actor=getattr(request, "user", None)
                )
            elif obj.status == MeetupDeletionRequest.STATUS_REJECTED:
                notify_meetup_deletion_status(
                    obj, approved=False, actor=getattr(request, "user", None)
                )

    def _approve_and_delete(self, request: HttpRequest, req_obj: MeetupDeletionRequest) -> None:
        with transaction.atomic():
            meetup = req_obj.meetup
            notify_meetup_deletion_status(
                req_obj, approved=True, actor=getattr(request, "user", None)
            )
            req_obj.status = MeetupDeletionRequest.STATUS_APPROVED
            req_obj.reviewed_by = request.user
            req_obj.meetup = None
            req_obj.save(update_fields=["status", "reviewed_by", "meetup", "updated_at"])
            if meetup is not None:
                meetup.delete()

    @action(description="Approve & Delete Meetup", url_path="approve-delete")
    def approve_and_delete_action(self, request: HttpRequest, object_id: int):
        req_obj = get_object_or_404(MeetupDeletionRequest, pk=object_id)
        if req_obj.status != MeetupDeletionRequest.STATUS_PENDING:
            self.message_user(request, "This request has already been reviewed.", messages.WARNING)
        else:
            self._approve_and_delete(request, req_obj)
            self.message_user(
                request,
                f"Deletion request approved and meetup '{req_obj.meetup_name}' deleted.",
                messages.SUCCESS,
            )
        return HttpResponseRedirect(
            request.META.get(
                "HTTP_REFERER", reverse("admin:meetups_meetupdeletionrequest_changelist")
            )
        )

    @action(description="Reject Request", url_path="reject")
    def reject_action(self, request: HttpRequest, object_id: int):
        req_obj = get_object_or_404(MeetupDeletionRequest, pk=object_id)
        if req_obj.status != MeetupDeletionRequest.STATUS_PENDING:
            self.message_user(request, "This request has already been reviewed.", messages.WARNING)
        else:
            req_obj.status = MeetupDeletionRequest.STATUS_REJECTED
            req_obj.reviewed_by = request.user
            req_obj.save(update_fields=["status", "reviewed_by", "updated_at"])
            notify_meetup_deletion_status(
                req_obj, approved=False, actor=getattr(request, "user", None)
            )
            self.message_user(
                request,
                f"Deletion request for '{req_obj.meetup_name}' rejected.",
                messages.WARNING,
            )
        return HttpResponseRedirect(
            request.META.get(
                "HTTP_REFERER", reverse("admin:meetups_meetupdeletionrequest_changelist")
            )
        )

    @admin.action(description="Approve & Delete selected meetups")
    def approve_and_delete_selected(self, request: HttpRequest, queryset):
        count = 0
        for req_obj in queryset.filter(status=MeetupDeletionRequest.STATUS_PENDING).select_related(
            "meetup"
        ):
            self._approve_and_delete(request, req_obj)
            count += 1
        self.message_user(
            request, f"{count} deletion request(s) approved and meetup(s) deleted.", messages.SUCCESS
        )

    @admin.action(description="Reject selected deletion requests")
    def reject_selected(self, request: HttpRequest, queryset):
        pending = list(
            queryset.filter(status=MeetupDeletionRequest.STATUS_PENDING).select_related(
                "meetup__convention", "requested_by"
            )
        )
        updated = queryset.filter(status=MeetupDeletionRequest.STATUS_PENDING).update(
            status=MeetupDeletionRequest.STATUS_REJECTED,
            reviewed_by=request.user,
        )
        for req_obj in pending:
            notify_meetup_deletion_status(
                req_obj, approved=False, actor=getattr(request, "user", None)
            )
        self.message_user(request, f"{updated} deletion request(s) rejected.", messages.WARNING)

