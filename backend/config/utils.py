"""Shared backend utilities for slug generation, lookup, social links, and ID parsing."""

import json

from django.db.models import Q, QuerySet
from django.http import Http404
from django.utils.html import format_html
from django.utils.text import slugify
from rest_framework import serializers
from unfold.widgets import SWITCH_CLASSES

ALLOWED_SOCIAL_KEYS = {"instagram", "twitter", "tiktok", "bluesky", "website", "other"}


def generate_unique_scoped_slug(
    model_cls,
    name: str,
    scope_kwargs: dict,
    *,
    exclude_pk=None,
    fallback: str = "item",
) -> str:
    """Generate a unique slug for `model_cls` scoped by `scope_kwargs`."""
    base_slug = slugify(name) or fallback
    slug = base_slug
    counter = 2
    qs = model_cls.objects.filter(**scope_kwargs)
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1
    return slug


def get_object_by_pk_or_slug(
    lookup: str | int,
    queryset: QuerySet,
    *,
    label: str = "Object",
):
    """Resolve a model instance by numeric ID or slug with a 404 fallback."""
    lookup_str = str(lookup)
    if lookup_str.isdigit():
        obj = queryset.filter(Q(id=int(lookup_str)) | Q(slug=lookup_str)).first()
    else:
        obj = queryset.filter(slug=lookup_str).first()
    if not obj:
        raise Http404(f"No {label} matches identifier: {lookup}")
    return obj


def parse_int_id_list(raw_value) -> list[int]:
    """Parse a comma-separated string or list of integer IDs."""
    if not raw_value:
        return []
    if isinstance(raw_value, str):
        return [int(x.strip()) for x in raw_value.split(",") if x.strip().isdigit()]
    if isinstance(raw_value, list):
        return [int(x) for x in raw_value if str(x).isdigit()]
    return []


def clean_social_links(value, *, drop_empty: bool = True) -> dict[str, str]:
    """Validate and normalize a social_links JSON object."""
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except Exception:
            raise serializers.ValidationError("Invalid JSON for social_links.") from None
    if not isinstance(value, dict):
        raise serializers.ValidationError("social_links must be an object.")
    cleaned: dict[str, str] = {}
    for k, v in value.items():
        if k in ALLOWED_SOCIAL_KEYS and isinstance(v, str):
            stripped = v.strip()
            if stripped or not drop_empty:
                cleaned[k] = stripped
    return cleaned


def render_admin_image_preview(image_field, thumb_field=None, *, size: int = 80):
    """Render a clickable thumbnail preview that opens the full-size image in a new tab."""
    if not image_field:
        return "—"
    full_url = image_field.url
    try:
        thumb_url = thumb_field.url if thumb_field else full_url
    except Exception:
        thumb_url = full_url
    return format_html(
        '<a href="{}" target="_blank" rel="noopener noreferrer" '
        'title="Open full size image" onclick="event.stopPropagation();">'
        '<img src="{}" width="{}" height="{}" '
        'style="object-fit:cover; border-radius:6px; cursor:zoom-in;" />'
        "</a>",
        full_url,
        thumb_url,
        size,
        size,
    )


def render_admin_toggle_checkbox(obj_pk: int, checked: bool, *, field_prefix: str):
    """Render an Unfold toggle switch checkbox that persists on changelist Save."""
    checked_attr = "checked" if checked else ""
    initial_input = (
        format_html(
            '<input type="hidden" name="{}_initial" value="{}" />',
            field_prefix,
            obj_pk,
        )
        if checked
        else ""
    )
    return format_html(
        '<label onclick="event.stopPropagation();" class="inline-flex items-center cursor-pointer">'
        '<input type="hidden" name="{}_present" value="{}" />'
        "{}"
        '<input type="checkbox" name="{}_ids" value="{}" {} '
        'onclick="event.stopPropagation();" '
        'class="{}" />'
        "</label>",
        field_prefix,
        obj_pk,
        initial_input,
        field_prefix,
        obj_pk,
        checked_attr,
        " ".join(SWITCH_CLASSES),
    )


def apply_admin_related_toggle(
    request,
    queryset: QuerySet,
    *,
    field_prefix: str,
    related_attr: str,
    target_field: str,
) -> None:
    """Persist toggled boolean states on a related parent model when changelist Save is clicked."""
    if request.method != "POST" or "_save" not in request.POST:
        return
    present_ids = {
        int(x) for x in request.POST.getlist(f"{field_prefix}_present") if x.isdigit()
    }
    initial_ids = {
        int(x) for x in request.POST.getlist(f"{field_prefix}_initial") if x.isdigit()
    }
    checked_ids = {
        int(x) for x in request.POST.getlist(f"{field_prefix}_ids") if x.isdigit()
    }
    changed_ids = {
        pk for pk in present_ids if (pk in checked_ids) != (pk in initial_ids)
    }
    if not changed_ids:
        return
    objs = queryset.filter(id__in=changed_ids).select_related(related_attr)
    updated_parents: dict[int, object] = {}
    related_model = None
    for obj in objs:
        parent = getattr(obj, related_attr, None)
        if parent is not None:
            setattr(parent, target_field, obj.id in checked_ids)
            updated_parents[parent.id] = parent
            related_model = parent.__class__
    if updated_parents and related_model is not None:
        related_model.objects.bulk_update(list(updated_parents.values()), [target_field])
