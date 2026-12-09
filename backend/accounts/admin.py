from allauth.account.admin import EmailAddressAdmin as BaseEmailAddressAdmin
from allauth.account.models import EmailAddress
from allauth.socialaccount.admin import SocialAccountAdmin as BaseSocialAccountAdmin
from allauth.socialaccount.models import SocialAccount
from config.admin_widgets import R2AdminMediaMixin
from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.http import HttpRequest, HttpResponseRedirect
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import action, display
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm

from .models import ContactMessage, LoginAttempt, User

# Unregister default allauth admins to replace them with Unfold-enhanced admins
admin.site.unregister(EmailAddress)
admin.site.unregister(SocialAccount)


@admin.register(EmailAddress)
class EmailAddressAdmin(ModelAdmin, BaseEmailAddressAdmin):
    pass


@admin.register(SocialAccount)
class SocialAccountAdmin(ModelAdmin, BaseSocialAccountAdmin):
    pass


class EmailAddressInline(TabularInline):
    model = EmailAddress
    extra = 0


class SocialAccountInline(TabularInline):
    model = SocialAccount
    extra = 0
    readonly_fields = ("provider", "uid", "last_login", "date_joined")
    can_delete = False


@admin.register(User)
class UserAdmin(R2AdminMediaMixin, ModelAdmin, DjangoUserAdmin):
    form = UserChangeForm
    add_form = UserCreationForm
    change_password_form = AdminPasswordChangeForm
    inlines = (EmailAddressInline, SocialAccountInline)
    list_display = (
        "username",
        "email",
        "display_name",
        "role_badge",
        "is_active",
        "is_staff",
        "date_joined",
    )
    list_filter = ("role", "is_staff", "is_active", "is_guest")
    ordering = ("-date_joined",)
    search_fields = ("username", "email", "display_name")
    fieldsets = DjangoUserAdmin.fieldsets + (
        (
            "Profile",
            {
                "fields": (
                    "display_name",
                    "avatar",
                    "avatar_preview",
                    "avatar_url",
                    "banner",
                    "banner_preview",
                    "role",
                    "is_guest",
                )
            },
        ),
    )
    readonly_fields = ("avatar_preview", "banner_preview")

    @display(
        description="Role",
        label={
            "admin": "danger",
            "user": "info",
        },
    )
    def role_badge(self, obj: User) -> str:
        return obj.role

    @display(description="Avatar")
    def avatar_preview(self, obj: User):
        url = obj.effective_avatar_url
        if url:
            return format_html(
                '<img src="{}" width="64" height="64" class="rounded-full" />',
                url,
            )
        return "-"

    @display(description="Banner")
    def banner_preview(self, obj: User):
        if obj.banner:
            return format_html('<img src="{}" width="200" class="rounded" />', obj.banner.url)
        return "-"

    @admin.action(description="Ban selected users")
    def ban_users(self, request, queryset) -> None:
        queryset.update(is_active=False)

    @admin.action(description="Unban selected users")
    def unban_users(self, request, queryset) -> None:
        queryset.update(is_active=True)

    actions = (ban_users, unban_users)


@admin.register(ContactMessage)
class ContactMessageAdmin(ModelAdmin):
    list_display = (
        "name",
        "topic",
        "contact_info_display",
        "status_badge",
        "created_at",
    )
    list_filter = ("status", "topic", "created_at")
    search_fields = ("name", "email", "discord_handle", "message", "submitted_by__username")
    readonly_fields = (
        "name",
        "email",
        "discord_handle",
        "topic",
        "message",
        "submitted_by",
        "created_at",
        "updated_at",
    )
    fieldsets = (
        (
            None,
            {
                "fields": (
                    "status",
                    "topic",
                    "name",
                    "email",
                    "discord_handle",
                    "submitted_by",
                    "message",
                )
            },
        ),
        (
            "Admin Review",
            {"fields": ("admin_notes", "created_at", "updated_at")},
        ),
    )
    actions = ("mark_resolved",)
    actions_detail = ("resolve_action",)

    @display(description="Contact")
    def contact_info_display(self, obj: ContactMessage) -> str:
        parts = [p for p in (obj.email, obj.discord_handle) if p]
        return " · ".join(parts) if parts else "-"

    @display(description="Status")
    def status_badge(self, obj: ContactMessage):
        colors = {
            "pending": "background-color: #fef08a; color: #854d0e;",
            "resolved": "background-color: #bbf7d0; color: #166534;",
        }
        style = colors.get(obj.status, "")
        return format_html(
            '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
            'font-size: 11px; text-transform: uppercase; {}">{}</span>',
            style,
            obj.get_status_display(),
        )

    @action(description="Mark Resolved", url_path="resolve")
    def resolve_action(self, request: HttpRequest, object_id: int):
        msg = get_object_or_404(ContactMessage, pk=object_id)
        msg.status = ContactMessage.STATUS_RESOLVED
        msg.save(update_fields=["status", "updated_at"])
        self.message_user(request, f"Message from '{msg.name}' marked as resolved.", messages.SUCCESS)
        return HttpResponseRedirect(
            request.META.get("HTTP_REFERER", reverse("admin:accounts_contactmessage_changelist"))
        )

    @admin.action(description="Mark selected messages as Resolved")
    def mark_resolved(self, request: HttpRequest, queryset) -> None:
        updated = queryset.filter(status=ContactMessage.STATUS_PENDING).update(
            status=ContactMessage.STATUS_RESOLVED
        )
        self.message_user(request, f"{updated} contact message(s) marked as resolved.", messages.SUCCESS)


@admin.register(LoginAttempt)
class LoginAttemptAdmin(ModelAdmin):
    list_display = (
        "created_at",
        "status_badge",
        "username",
        "ip_address",
        "path",
        "user",
    )
    list_filter = ("status", "path", "created_at")
    search_fields = ("username", "ip_address", "user__username", "user__email", "user_agent")
    readonly_fields = (
        "created_at",
        "status",
        "username",
        "user",
        "ip_address",
        "path",
        "user_agent",
    )
    ordering = ("-created_at",)
    list_per_page = 50

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj=None) -> bool:
        return False

    @display(description="Status")
    def status_badge(self, obj: LoginAttempt):
        colors = {
            LoginAttempt.STATUS_SUCCESS: "background-color: #bbf7d0; color: #166534;",
            LoginAttempt.STATUS_FAILED: "background-color: #fecaca; color: #991b1b;",
            LoginAttempt.STATUS_LOCKED: "background-color: #fed7aa; color: #9a3412;",
        }
        style = colors.get(obj.status, "")
        return format_html(
            '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
            'font-size: 11px; text-transform: uppercase; {}">{}</span>',
            style,
            obj.get_status_display(),
        )
