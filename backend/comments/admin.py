from django.contrib import admin
from django.db.models import QuerySet
from django.utils import timezone
from django.utils.html import format_html
from unfold.admin import ModelAdmin
from unfold.decorators import action, display

from .models import Comment, CommentSetting


class StatusListFilter(admin.SimpleListFilter):
    title = "status"
    parameter_name = "status"

    def lookups(self, request, model_admin):
        return (("live", "Live"), ("deleted", "Deleted"))

    def queryset(self, request, queryset: QuerySet) -> QuerySet:
        if self.value() == "deleted":
            return queryset.filter(deleted_at__isnull=False)
        if self.value() == "live":
            return queryset.filter(deleted_at__isnull=True)
        return queryset


@admin.register(CommentSetting)
class CommentSettingAdmin(ModelAdmin):
    list_display = (
        "__str__",
        "unmount_all_comment_sections",
        "unmount_all_meetup_comments",
        "unmount_all_album_comments",
        "unmount_all_artist_comments",
        "updated_at",
    )
    list_editable = (
        "unmount_all_comment_sections",
        "unmount_all_meetup_comments",
        "unmount_all_album_comments",
        "unmount_all_artist_comments",
    )
    readonly_fields = ("updated_at",)

    def has_add_permission(self, request):
        return not CommentSetting.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Comment)
class CommentAdmin(ModelAdmin):
    list_display = ("id", "author", "meetup", "album", "artist", "parent", "status", "created_at")
    list_filter = (StatusListFilter, "meetup", "album", "artist", "author")
    search_fields = ("body", "author__username", "meetup__name", "album__title", "artist__name")
    list_select_related = ("author", "meetup", "album", "artist", "parent")
    readonly_fields = ("deleted_at",)

    @display(
        description="Status",
        label={
            "Live": "success",
            "Deleted": "danger",
        },
    )
    def status(self, obj: Comment):
        return "Deleted" if obj.is_deleted else "Live"

    @display(description="Author")
    def author_preview(self, obj: Comment):
        if not obj.author:
            return "Deleted account"
        if obj.author.avatar_url:
            return format_html(
                '<img src="{}" width="32" height="32" class="rounded-full inline" /> {}',
                obj.author.avatar_url,
                obj.author,
            )
        return str(obj.author)

    @action(description="Soft delete selected comments")
    def soft_delete(self, request, queryset: QuerySet) -> None:
        queryset.update(deleted_at=timezone.now())

    @action(description="Restore selected comments")
    def restore(self, request, queryset: QuerySet) -> None:
        queryset.update(deleted_at=None)

    actions = (soft_delete, restore)
