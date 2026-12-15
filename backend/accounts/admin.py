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
from django.utils import timezone
from django.utils.html import format_html
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import action, display
from unfold.forms import AdminPasswordChangeForm, UserChangeForm, UserCreationForm

from .models import ContactMessage, LoginAttempt, Report, User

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
        "ban_status_badge",
        "is_active",
        "is_staff",
        "date_joined",
    )
    list_filter = ("role", "is_banned", "is_staff", "is_active", "is_guest")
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
                    "social_links",
                    "role",
                    "is_guest",
                )
            },
        ),
        (
            "Moderation / Ban",
            {
                "fields": (
                    "is_banned",
                    "ban_reason",
                    "banned_until",
                    "banned_at",
                    "banned_by",
                )
            },
        ),
    )
    readonly_fields = ("avatar_preview", "banner_preview", "banned_at", "banned_by")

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

    @display(description="Moderation")
    def ban_status_badge(self, obj: User):
        if obj.is_banned:
            label = "Suspended" if obj.banned_until else "Banned"
            return format_html(
                '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
                'font-size: 11px; text-transform: uppercase; background-color: #fecaca; color: #991b1b;">{}</span>',
                label,
            )
        return format_html(
            '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
            'font-size: 11px; text-transform: uppercase; background-color: #bbf7d0; color: #166534;">{}</span>',
            "Active",
        )

    def save_model(self, request, obj: User, form, change) -> None:
        if change and "is_banned" in getattr(form, "changed_data", []):
            if obj.is_banned:
                obj.is_active = False
                obj.banned_at = obj.banned_at or timezone.now()
                obj.banned_by = getattr(request, "user", None)
            else:
                obj.is_active = True
                obj.ban_reason = ""
                obj.banned_at = None
                obj.banned_until = None
                obj.banned_by = None
        super().save_model(request, obj, form, change)

    @admin.action(description="Ban selected users")
    def ban_users(self, request, queryset) -> None:
        actor = getattr(request, "user", None)
        count = 0
        for u in queryset:
            if actor and u.pk == actor.pk:
                continue
            u.ban(reason=u.ban_reason or "Banned by moderator", by=actor)
            count += 1
        self.message_user(request, f"{count} user(s) banned.", messages.WARNING)

    @admin.action(description="Unban selected users")
    def unban_users(self, request, queryset) -> None:
        count = 0
        for u in queryset:
            u.unban()
            count += 1
        self.message_user(request, f"{count} user(s) unbanned.", messages.SUCCESS)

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


@admin.register(Report)
class ReportAdmin(ModelAdmin):
    list_display = (
        "reported_user",
        "reason",
        "target_summary",
        "reporter",
        "status_badge",
        "created_at",
    )
    list_filter = ("status", "reason", "created_at")
    search_fields = (
        "reported_user__username",
        "reporter__username",
        "details",
        "admin_notes",
    )
    readonly_fields = (
        "reporter",
        "reported_user",
        "content_type",
        "object_id",
        "target_summary",
        "reason",
        "details",
        "reviewed_by",
        "created_at",
        "updated_at",
    )
    fieldsets = (
        (
            "Report Details",
            {
                "fields": (
                    "status",
                    "reported_user",
                    "reporter",
                    "reason",
                    "details",
                    "target_summary",
                )
            },
        ),
        (
            "Moderation Review",
            {"fields": ("reviewed_by", "admin_notes", "created_at", "updated_at")},
        ),
    )
    actions = (
        "resolve_selected",
        "dismiss_selected",
        "ban_reported_users",
        "delete_reported_content_and_resolve",
    )
    actions_detail = (
        "resolve_action",
        "dismiss_action",
        "ban_reported_user_action",
        "delete_content_action",
    )

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    @display(description="Target")
    def target_summary(self, obj: Report) -> str:
        if obj.target is not None:
            return f"{obj.content_type.model}: {obj.target}"
        if obj.content_type and obj.object_id:
            return f"{obj.content_type.model} #{obj.object_id} (deleted)"
        return "User profile"

    @display(description="Status")
    def status_badge(self, obj: Report):
        colors = {
            Report.STATUS_PENDING: "background-color: #fef08a; color: #854d0e;",
            Report.STATUS_RESOLVED: "background-color: #bbf7d0; color: #166534;",
            Report.STATUS_DISMISSED: "background-color: #e4e4e7; color: #3f3f46;",
        }
        style = colors.get(obj.status, "")
        return format_html(
            '<span style="padding: 2px 8px; border-radius: 4px; font-weight: bold; '
            'font-size: 11px; text-transform: uppercase; {}">{}</span>',
            style,
            obj.get_status_display(),
        )

    def _redirect_back(self, request: HttpRequest):
        return HttpResponseRedirect(
            request.META.get("HTTP_REFERER", reverse("admin:accounts_report_changelist"))
        )

    @action(description="Mark Resolved", url_path="resolve")
    def resolve_action(self, request: HttpRequest, object_id: int):
        report = get_object_or_404(Report, pk=object_id)
        report.status = Report.STATUS_RESOLVED
        report.reviewed_by = getattr(request, "user", None)
        report.save(update_fields=["status", "reviewed_by", "updated_at"])
        self.message_user(request, "Report marked as resolved.", messages.SUCCESS)
        return self._redirect_back(request)

    @action(description="Dismiss Report", url_path="dismiss")
    def dismiss_action(self, request: HttpRequest, object_id: int):
        report = get_object_or_404(Report, pk=object_id)
        report.status = Report.STATUS_DISMISSED
        report.reviewed_by = getattr(request, "user", None)
        report.save(update_fields=["status", "reviewed_by", "updated_at"])
        self.message_user(request, "Report dismissed.", messages.INFO)
        return self._redirect_back(request)

    @action(description="Ban Reported User", url_path="ban-user")
    def ban_reported_user_action(self, request: HttpRequest, object_id: int):
        report = get_object_or_404(Report.objects.select_related("reported_user"), pk=object_id)
        actor = getattr(request, "user", None)
        if actor and report.reported_user_id == actor.pk:
            self.message_user(request, "You cannot ban yourself.", messages.ERROR)
        else:
            report.reported_user.ban(
                reason=f"Report ({report.get_reason_display()})",
                by=actor,
            )
            report.status = Report.STATUS_RESOLVED
            report.reviewed_by = actor
            report.save(update_fields=["status", "reviewed_by", "updated_at"])
            self.message_user(
                request,
                f"User '{report.reported_user.username}' banned and report resolved.",
                messages.WARNING,
            )
        return self._redirect_back(request)

    @action(description="Delete Reported Content & Resolve", url_path="delete-content")
    def delete_content_action(self, request: HttpRequest, object_id: int):
        report = get_object_or_404(Report, pk=object_id)
        target = report.target
        if target is None:
            self.message_user(request, "No target content to delete.", messages.WARNING)
        else:
            target.delete()
            report.status = Report.STATUS_RESOLVED
            report.reviewed_by = getattr(request, "user", None)
            report.save(update_fields=["status", "reviewed_by", "updated_at"])
            self.message_user(request, "Reported content deleted and report resolved.", messages.SUCCESS)
        return self._redirect_back(request)

    @admin.action(description="Mark selected reports as Resolved")
    def resolve_selected(self, request: HttpRequest, queryset):
        updated = queryset.update(
            status=Report.STATUS_RESOLVED, reviewed_by=getattr(request, "user", None)
        )
        self.message_user(request, f"{updated} report(s) marked as resolved.", messages.SUCCESS)

    @admin.action(description="Dismiss selected reports")
    def dismiss_selected(self, request: HttpRequest, queryset):
        updated = queryset.update(
            status=Report.STATUS_DISMISSED, reviewed_by=getattr(request, "user", None)
        )
        self.message_user(request, f"{updated} report(s) dismissed.", messages.INFO)

    @admin.action(description="Ban reported users & resolve")
    def ban_reported_users(self, request: HttpRequest, queryset):
        actor = getattr(request, "user", None)
        count = 0
        for report in queryset.select_related("reported_user"):
            if actor and report.reported_user_id == actor.pk:
                continue
            report.reported_user.ban(
                reason=f"Report ({report.get_reason_display()})",
                by=actor,
            )
            report.status = Report.STATUS_RESOLVED
            report.reviewed_by = actor
            report.save(update_fields=["status", "reviewed_by", "updated_at"])
            count += 1
        self.message_user(request, f"{count} user(s) banned and report(s) resolved.", messages.WARNING)

    @admin.action(description="Delete reported content & resolve")
    def delete_reported_content_and_resolve(self, request: HttpRequest, queryset):
        actor = getattr(request, "user", None)
        count = 0
        for report in queryset:
            if report.target is not None:
                report.target.delete()
                count += 1
            report.status = Report.STATUS_RESOLVED
            report.reviewed_by = actor
            report.save(update_fields=["status", "reviewed_by", "updated_at"])
        self.message_user(
            request,
            f"{count} reported item(s) deleted and reports resolved.",
            messages.SUCCESS,
        )
