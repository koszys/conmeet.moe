import contextlib
import uuid

from config.storage import delete_image_and_cache
from config.utils import generate_unique_scoped_slug
from conventions.models import Convention
from django.conf import settings
from django.core.files.storage import default_storage
from django.db import models
from django.db.models.signals import post_delete, pre_save
from django.dispatch import receiver
from django.utils.text import slugify
from imagekit.models import ImageSpecField, ProcessedImageField
from imagekit.processors import ResizeToFill, ResizeToFit

ARTIST_TAG_CHOICES = [
    "Prints",
    "Charms",
    "Stickers",
    "Commissions",
    "Plushies",
    "Apparel",
    "Keychains",
    "Pins",
    "Original Art",
    "Fanart",
]


def _get_artist_folder(artist: "ArtistEntry | None", artist_id: int | str | None = None) -> str:
    resolved_id = artist_id or (artist.id if artist else None) or "pending"
    artist_name_slug = (
        slugify(artist.name)[:30] if artist and getattr(artist, "name", None) else ""
    )
    return f"{resolved_id}_{artist_name_slug}" if artist_name_slug else f"{resolved_id}"


def _get_convention_slug(artist: "ArtistEntry | None") -> str:
    if artist and getattr(artist, "convention", None):
        return artist.convention.slug or f"con-{artist.convention_id}"
    if artist and getattr(artist, "convention_id", None):
        return f"con-{artist.convention_id}"
    return "unknown-convention"


def artist_cover_upload_path(instance: "ArtistEntry", filename: str) -> str:
    """
    Generate Cloudflare R2 storage key inside the artist entry's folder:
    artist_alley/{convention_slug}/{artist_id}_{artist_slug}/cover_{uuid[:8]}.webp
    """
    unique_id = uuid.uuid4().hex[:8]
    convention_slug = _get_convention_slug(instance)
    artist_folder = _get_artist_folder(instance, getattr(instance, "id", None))
    return f"artist_alley/{convention_slug}/{artist_folder}/cover_{unique_id}.webp"


artist_cover_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


def artist_infographic_upload_path(instance: "ArtistEntry", filename: str) -> str:
    """
    Generate Cloudflare R2 storage key inside the artist entry's folder:
    artist_alley/{convention_slug}/{artist_id}_{artist_slug}/infographic_{uuid[:8]}.webp
    """
    unique_id = uuid.uuid4().hex[:8]
    convention_slug = _get_convention_slug(instance)
    artist_folder = _get_artist_folder(instance, getattr(instance, "id", None))
    return f"artist_alley/{convention_slug}/{artist_folder}/infographic_{unique_id}.webp"


artist_infographic_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


def artist_infographic_item_upload_path(instance: "ArtistInfographic", filename: str) -> str:
    """
    Generate Cloudflare R2 storage key inside the artist entry's folder:
    artist_alley/{convention_slug}/{artist_id}_{artist_slug}/infographic_{order:02d}_{uuid[:8]}.webp
    """
    unique_id = uuid.uuid4().hex[:8]
    order_val = getattr(instance, "order", 0) or 0
    order_prefix = f"{order_val:02d}"
    artist = getattr(instance, "artist", None)
    convention_slug = _get_convention_slug(artist)
    artist_folder = _get_artist_folder(artist, getattr(instance, "artist_id", None))
    return f"artist_alley/{convention_slug}/{artist_folder}/infographic_{order_prefix}_{unique_id}.webp"


artist_infographic_item_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


def artist_photo_upload_path(instance: "ArtistPhoto", filename: str) -> str:
    """
    Generate Cloudflare R2 storage key organized by convention and artist entry:
    artist_alley/{convention_slug}/{artist_id}_{artist_slug}/{order:02d}_{uuid[:8]}.webp
    """
    ext = "webp"
    unique_id = uuid.uuid4().hex[:8]
    order_val = getattr(instance, "order", 0) or 0
    order_prefix = f"{order_val:02d}"

    artist = getattr(instance, "artist", None)
    convention_slug = _get_convention_slug(artist)
    artist_folder = _get_artist_folder(artist, getattr(instance, "artist_id", None))

    return f"artist_alley/{convention_slug}/{artist_folder}/{order_prefix}_{unique_id}.{ext}"


artist_photo_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


class ArtistEntry(models.Model):
    convention = models.ForeignKey(
        Convention,
        on_delete=models.CASCADE,
        related_name="artist_entries",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="artist_entries",
    )
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, blank=True)
    table_number = models.CharField(max_length=40, blank=True)
    location = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    tags = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    cover_image = ProcessedImageField(
        upload_to=artist_cover_upload_path,
        blank=True,
        null=True,
        processors=[ResizeToFit(1920, 1920)],
        format="WEBP",
        options={"quality": 85},
    )
    cover_image_thumb = ImageSpecField(
        source="cover_image",
        processors=[ResizeToFill(800, 500)],
        format="WEBP",
        options={"quality": 75},
    )
    COVER_LAYOUT_CHOICES = [
        ("banner", "Banner"),
        ("poster", "Poster"),
    ]
    cover_layout = models.CharField(
        max_length=10,
        choices=COVER_LAYOUT_CHOICES,
        default="banner",
        help_text="Display style: 'banner' (landscape) or 'poster' (portrait)",
    )
    infographic_image = ProcessedImageField(
        upload_to=artist_infographic_upload_path,
        blank=True,
        null=True,
        processors=[ResizeToFit(2048, 2048)],
        format="WEBP",
        options={"quality": 90},
    )
    infographic_image_thumb = ImageSpecField(
        source="infographic_image",
        processors=[ResizeToFit(800, 800)],
        format="WEBP",
        options={"quality": 80},
    )
    cover_photo = models.ForeignKey(
        "ArtistPhoto",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    favorites_count = models.PositiveIntegerField(default=0)
    photos_count = models.PositiveIntegerField(default=0)
    unmount_comments = models.BooleanField(
        default=False,
        help_text="Completely unmount and hide the comment section for this artist entry.",
    )
    unmount_entry = models.BooleanField(
        default=False,
        help_text="Completely unmount and hide this specific artist entry.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Artist Entry"
        verbose_name_plural = "Artist Entries"
        constraints = [
            models.UniqueConstraint(
                fields=["convention", "slug"],
                name="unique_artist_slug_per_convention",
            )
        ]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = generate_unique_scoped_slug(
                ArtistEntry,
                self.name,
                {"convention": self.convention},
                exclude_pk=self.pk,
                fallback="artist",
            )
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        table = f" [{self.table_number}]" if self.table_number else ""
        return f"{self.name}{table} ({self.convention.name})"


class ArtistPhoto(models.Model):
    artist = models.ForeignKey(
        ArtistEntry,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    image = ProcessedImageField(
        upload_to=artist_photo_upload_path,
        processors=[ResizeToFit(2048, 2048)],
        format="WEBP",
        options={"quality": 85},
    )
    image_thumb = ImageSpecField(
        source="image",
        processors=[ResizeToFill(400, 400)],
        format="WEBP",
        options={"quality": 75},
    )
    caption = models.CharField(max_length=255, blank=True)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "created_at"]

    def __str__(self) -> str:
        return f"Photo {self.id} for {self.artist.name}"


class ArtistInfographic(models.Model):
    artist = models.ForeignKey(
        ArtistEntry,
        on_delete=models.CASCADE,
        related_name="infographics",
    )
    image = ProcessedImageField(
        upload_to=artist_infographic_item_upload_path,
        processors=[ResizeToFit(2048, 2048)],
        format="WEBP",
        options={"quality": 90},
    )
    image_thumb = ImageSpecField(
        source="image",
        processors=[ResizeToFit(800, 800)],
        format="WEBP",
        options={"quality": 80},
    )
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "created_at"]

    def __str__(self) -> str:
        return f"Infographic {self.id} for {self.artist.name}"


class ArtistFavorite(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="artist_favorites",
    )
    artist = models.ForeignKey(
        ArtistEntry,
        on_delete=models.CASCADE,
        related_name="favorites",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "artist"],
                name="unique_artist_favorite",
            )
        ]

    def __str__(self) -> str:
        return f"{self.user} favorited artist {self.artist_id}"


@receiver(pre_save, sender=ArtistPhoto)
def cleanup_artist_photo_replaced_image(sender, instance: ArtistPhoto, **kwargs):
    """When an ArtistPhoto's image is replaced, delete the old file and cache from R2."""
    if not instance.pk:
        return
    try:
        old_instance = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return

    old_image = old_instance.image
    new_image = instance.image
    old_name = old_image.name if old_image else None
    new_name = new_image.name if new_image else None

    if old_name and old_name != new_name:
        delete_image_and_cache(old_image)


@receiver(post_delete, sender=ArtistPhoto)
def cleanup_artist_photo_r2_storage(sender, instance: ArtistPhoto, **kwargs):
    """Delete individual artist photo file and its cache from R2 when deleted."""
    if instance.image:
        delete_image_and_cache(instance.image)


@receiver(pre_save, sender=ArtistInfographic)
def cleanup_artist_infographic_replaced_image(sender, instance: ArtistInfographic, **kwargs):
    """When an ArtistInfographic's image is replaced, delete the old file and cache from R2."""
    if not instance.pk:
        return
    try:
        old_instance = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return

    old_image = old_instance.image
    new_image = instance.image
    old_name = old_image.name if old_image else None
    new_name = new_image.name if new_image else None

    if old_name and old_name != new_name:
        delete_image_and_cache(old_image)


@receiver(post_delete, sender=ArtistInfographic)
def cleanup_artist_infographic_r2_storage(sender, instance: ArtistInfographic, **kwargs):
    """Delete individual infographic file and its cache from R2 when deleted."""
    if instance.image:
        delete_image_and_cache(instance.image)


@receiver(pre_save, sender=ArtistEntry)
def cleanup_artist_replaced_cover(sender, instance: ArtistEntry, **kwargs):
    """When an ArtistEntry's cover_image or infographic_image is replaced or cleared, delete the old file from R2."""
    if not instance.pk:
        return
    try:
        old_instance = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return

    for field_name in ("cover_image", "infographic_image"):
        old_image = getattr(old_instance, field_name)
        new_image = getattr(instance, field_name)
        old_name = old_image.name if old_image else None
        new_name = new_image.name if new_image else None
        if old_name and old_name != new_name:
            delete_image_and_cache(old_image)


@receiver(post_delete, sender=ArtistEntry)
def cleanup_artist_entry_r2_storage(sender, instance: ArtistEntry, **kwargs):
    """Purge all R2 storage objects under the artist entry's prefix when deleted."""
    if instance.cover_image:
        delete_image_and_cache(instance.cover_image)
    if instance.infographic_image:
        delete_image_and_cache(instance.infographic_image)
    bucket = getattr(default_storage, "bucket", None)
    if not bucket or not instance.id:
        return
    convention_slug = (
        getattr(instance.convention, "slug", None)
        if getattr(instance, "convention", None)
        else None
    )
    prefixes = []
    if convention_slug:
        prefixes.append(f"artist_alley/{convention_slug}/{instance.id}")
    if instance.convention_id:
        prefixes.append(f"artist_alley/con-{instance.convention_id}/{instance.id}")
    for prefix in prefixes:
        with contextlib.suppress(Exception):
            bucket.objects.filter(Prefix=prefix).delete()


class ArtistAlleySetting(models.Model):
    unmount_all_artist_alley = models.BooleanField(
        default=False,
        help_text="Unmount ALL Artist Alley pages sitewide.",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Artist Alley Setting"
        verbose_name_plural = "Artist Alley Settings"

    def __str__(self) -> str:
        state = "UNMOUNTED (Hidden)" if self.unmount_all_artist_alley else "Mounted (Active)"
        return f"Global Artist Alley Settings: {state}"

    @classmethod
    def get_settings(cls) -> "ArtistAlleySetting":
        obj, _ = cls.objects.get_or_create(id=1)
        return obj


def _get_template_folder(template: "ArtistTemplate | None", template_id: int | str | None = None) -> tuple[str, str]:
    user_id = str(getattr(template, "created_by_id", None) or "unknown")
    resolved_id = str(template_id or (template.id if template else None) or "pending")
    return user_id, resolved_id


def artist_template_cover_upload_path(instance: "ArtistTemplate", filename: str) -> str:
    user_id, tpl_id = _get_template_folder(instance, getattr(instance, "id", None))
    return f"artist_alley/templates/{user_id}/{tpl_id}/cover_{uuid.uuid4().hex[:8]}.webp"


artist_template_cover_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


def artist_template_infographic_upload_path(instance: "ArtistTemplateInfographic", filename: str) -> str:
    order_prefix = f"{getattr(instance, 'order', 0) or 0:02d}"
    user_id, tpl_id = _get_template_folder(
        getattr(instance, "template", None), getattr(instance, "template_id", None)
    )
    return (
        f"artist_alley/templates/{user_id}/{tpl_id}/"
        f"infographic_{order_prefix}_{uuid.uuid4().hex[:8]}.webp"
    )


artist_template_infographic_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


def artist_template_photo_upload_path(instance: "ArtistTemplatePhoto", filename: str) -> str:
    order_prefix = f"{getattr(instance, 'order', 0) or 0:02d}"
    user_id, tpl_id = _get_template_folder(
        getattr(instance, "template", None), getattr(instance, "template_id", None)
    )
    return (
        f"artist_alley/templates/{user_id}/{tpl_id}/"
        f"{order_prefix}_{uuid.uuid4().hex[:8]}.webp"
    )


artist_template_photo_upload_path.base_folder = "artist_alley"  # type: ignore[attr-defined]


class ArtistTemplate(models.Model):
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="artist_templates",
    )
    template_name = models.CharField(max_length=80)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    tags = models.JSONField(default=list, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    cover_image = ProcessedImageField(
        upload_to=artist_template_cover_upload_path,
        blank=True,
        null=True,
        processors=[ResizeToFit(1920, 1920)],
        format="WEBP",
        options={"quality": 85},
    )
    cover_image_thumb = ImageSpecField(
        source="cover_image",
        processors=[ResizeToFill(800, 500)],
        format="WEBP",
        options={"quality": 75},
    )
    cover_layout = models.CharField(
        max_length=10,
        choices=ArtistEntry.COVER_LAYOUT_CHOICES,
        default="banner",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]
        verbose_name = "Artist Template"
        verbose_name_plural = "Artist Templates"

    def __str__(self) -> str:
        return f"{self.template_name} ({self.name})"


class ArtistTemplateInfographic(models.Model):
    template = models.ForeignKey(
        ArtistTemplate,
        on_delete=models.CASCADE,
        related_name="infographics",
    )
    image = ProcessedImageField(
        upload_to=artist_template_infographic_upload_path,
        processors=[ResizeToFit(2048, 2048)],
        format="WEBP",
        options={"quality": 90},
    )
    image_thumb = ImageSpecField(
        source="image",
        processors=[ResizeToFill(600, 600)],
        format="WEBP",
        options={"quality": 75},
    )
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Artist Template Infographic"
        verbose_name_plural = "Artist Template Infographics"

    def __str__(self) -> str:
        return f"Template Infographic #{self.id} for template {self.template_id}"


class ArtistTemplatePhoto(models.Model):
    template = models.ForeignKey(
        ArtistTemplate,
        on_delete=models.CASCADE,
        related_name="photos",
    )
    image = ProcessedImageField(
        upload_to=artist_template_photo_upload_path,
        processors=[ResizeToFit(1920, 1920)],
        format="WEBP",
        options={"quality": 82},
    )
    image_thumb = ImageSpecField(
        source="image",
        processors=[ResizeToFill(500, 500)],
        format="WEBP",
        options={"quality": 75},
    )
    caption = models.CharField(max_length=100, blank=True)
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Artist Template Photo"
        verbose_name_plural = "Artist Template Photos"

    def __str__(self) -> str:
        return f"Template Photo #{self.id} for template {self.template_id}"


def _cleanup_replaced_image_field(sender, instance, field_name: str) -> None:
    if not instance.pk:
        return
    try:
        old_instance = sender.objects.get(pk=instance.pk)
    except sender.DoesNotExist:
        return
    old_image = getattr(old_instance, field_name)
    new_image = getattr(instance, field_name)
    old_name = old_image.name if old_image else None
    new_name = new_image.name if new_image else None
    if old_name and old_name != new_name:
        delete_image_and_cache(old_image)


@receiver(pre_save, sender=ArtistTemplate)
def cleanup_artist_template_replaced_cover(sender, instance: ArtistTemplate, **kwargs):
    _cleanup_replaced_image_field(sender, instance, "cover_image")


@receiver(post_delete, sender=ArtistTemplate)
def cleanup_artist_template_r2_storage(sender, instance: ArtistTemplate, **kwargs):
    if instance.cover_image:
        delete_image_and_cache(instance.cover_image)
    bucket = getattr(default_storage, "bucket", None)
    if not bucket or not instance.id or not instance.created_by_id:
        return
    prefix = f"artist_alley/templates/{instance.created_by_id}/{instance.id}"
    with contextlib.suppress(Exception):
        bucket.objects.filter(Prefix=prefix).delete()


@receiver(pre_save, sender=ArtistTemplateInfographic)
def cleanup_artist_template_infographic_replaced_image(
    sender, instance: ArtistTemplateInfographic, **kwargs
):
    _cleanup_replaced_image_field(sender, instance, "image")


@receiver(post_delete, sender=ArtistTemplateInfographic)
def cleanup_artist_template_infographic_r2_storage(
    sender, instance: ArtistTemplateInfographic, **kwargs
):
    if instance.image:
        delete_image_and_cache(instance.image)


@receiver(pre_save, sender=ArtistTemplatePhoto)
def cleanup_artist_template_photo_replaced_image(sender, instance: ArtistTemplatePhoto, **kwargs):
    _cleanup_replaced_image_field(sender, instance, "image")


@receiver(post_delete, sender=ArtistTemplatePhoto)
def cleanup_artist_template_photo_r2_storage(sender, instance: ArtistTemplatePhoto, **kwargs):
    if instance.image:
        delete_image_and_cache(instance.image)
