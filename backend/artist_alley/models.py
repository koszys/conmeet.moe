import contextlib
import uuid

from config.storage import delete_image_and_cache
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
    "Zines",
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
            base_slug = slugify(self.name) or "artist"
            slug = base_slug
            counter = 2
            while (
                ArtistEntry.objects.filter(convention=self.convention, slug=slug)
                .exclude(pk=self.pk)
                .exists()
            ):
                slug = f"{base_slug}-{counter}"
                counter += 1
            self.slug = slug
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
