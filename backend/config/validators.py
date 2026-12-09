"""Shared validation helpers for uploaded files and media."""

from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_uploaded_image(file, max_size_mb: int = 10):
    """Validate uploaded image file size and verify image format with Pillow."""
    if not file:
        return file

    max_bytes = max_size_mb * 1024 * 1024
    if file.size > max_bytes:
        raise serializers.ValidationError(f"Image file size must not exceed {max_size_mb}MB.")

    pos = file.tell() if hasattr(file, "tell") else 0
    try:
        file.seek(0)
        with Image.open(file) as img:
            img_format = (img.format or "").upper()
            if img_format == "GIF":
                raise serializers.ValidationError("GIF format is not supported.")
            if img_format not in ALLOWED_IMAGE_FORMATS:
                raise serializers.ValidationError(
                    "Unsupported image format. Allowed: PNG, JPG, WEBP."
                )
    except serializers.ValidationError:
        raise
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError) as exc:
        raise serializers.ValidationError("Invalid or corrupted image file.") from exc
    finally:
        if hasattr(file, "seek"):
            file.seek(pos)

    return file


def validate_uploaded_images(files, field_name: str = "photos", max_size_mb: int = 10) -> None:
    """Validate a list of uploaded image files, attributing errors to field_name."""
    for file in files:
        try:
            validate_uploaded_image(file, max_size_mb=max_size_mb)
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({field_name: exc.detail[0]}) from exc
