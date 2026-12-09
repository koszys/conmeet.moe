import io
from datetime import date, timedelta

import pytest
from accounts.models import User
from artist_alley.models import (
    ArtistAlleySetting,
    ArtistEntry,
    ArtistFavorite,
    ArtistPhoto,
    ArtistTemplate,
)
from comments.models import Comment, CommentSetting
from conventions.models import Convention
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


def _make_user(username: str, *, is_staff: bool = False) -> User:
    return User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="password123",
        is_staff=is_staff,
    )


def _make_convention(slug: str = "anime-expo") -> Convention:
    today = date.today()
    return Convention.objects.create(
        name="Anime Expo",
        slug=slug,
        city="Los Angeles",
        country="USA",
        starts_at=today + timedelta(days=10),
        ends_at=today + timedelta(days=13),
        is_active=True,
    )


def _make_test_image(name: str = "art.png", color: tuple[int, int, int] = (200, 100, 150)):
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=color).save(buf, format="PNG")
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type="image/png")


def test_create_list_filter_artist_entries() -> None:
    user = _make_user("artist1")
    con = _make_convention()
    client = APIClient()
    client.force_authenticate(user=user)

    resp = client.post(
        f"/api/v1/conventions/{con.slug}/artist-alley/",
        data={
            "name": "Miku Studio",
            "table_number": "A-12",
            "location": "Hall B",
            "description": "Holographic prints and acrylic charms",
            "tags": '["Prints", "Charms", "InvalidTag"]',
            "social_links": '{"twitter": "@mikustudio", "instagram": "miku.art"}',
            "captions": '["Main Poster", "Keychain Set"]',
            "cover_index": "1",
            "photos": [_make_test_image("p1.png"), _make_test_image("p2.png")],
        },
        format="multipart",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    entry_id = resp.data["id"]
    entry = ArtistEntry.objects.get(id=entry_id)
    assert entry.tags == ["Prints", "Charms"]
    assert entry.social_links == {"twitter": "@mikustudio", "instagram": "miku.art"}
    assert entry.photos_count == 2
    assert entry.cover_photo_id == entry.photos.order_by("order")[1].id

    # Create second entry for filtering
    ArtistEntry.objects.create(
        convention=con,
        created_by=user,
        name="Plushie Corner",
        table_number="C-04",
        tags=["Plushies"],
    )

    # Search by q (table_number & name)
    guest_client = APIClient()
    q_resp = guest_client.get(f"/api/v1/conventions/{con.slug}/artist-alley/?q=A-12")
    assert q_resp.status_code == status.HTTP_200_OK
    assert [row["name"] for row in q_resp.data["results"]] == ["Miku Studio"]
    assert len(q_resp.data["results"][0]["preview_photos"]) == 2

    # Filter by tag
    tag_resp = guest_client.get(f"/api/v1/conventions/{con.slug}/artist-alley/?tag=Plushies")
    assert tag_resp.status_code == status.HTTP_200_OK
    assert [row["name"] for row in tag_resp.data["results"]] == ["Plushie Corner"]


def test_artist_favorite_and_saved_tab() -> None:
    owner = _make_user("owner")
    fan = _make_user("fan")
    con = _make_convention()
    e1 = ArtistEntry.objects.create(convention=con, created_by=owner, name="Alpha Art")
    ArtistEntry.objects.create(convention=con, created_by=owner, name="Beta Art")

    client = APIClient()
    client.force_authenticate(user=fan)

    toggle_resp = client.post(f"/api/v1/artist-alley/{e1.id}/favorite/")
    assert toggle_resp.status_code == status.HTTP_200_OK
    assert toggle_resp.data == {"is_favorited": True, "favorites_count": 1}

    saved_resp = client.get(f"/api/v1/conventions/{con.slug}/artist-alley/?tab=saved")
    assert saved_resp.status_code == status.HTTP_200_OK
    assert [row["name"] for row in saved_resp.data["results"]] == ["Alpha Art"]

    # Unfavorite
    toggle_off = client.post(f"/api/v1/artist-alley/{e1.id}/favorite/")
    assert toggle_off.data == {"is_favorited": False, "favorites_count": 0}


def test_artist_update_delete_permissions() -> None:
    owner = _make_user("owner")
    other = _make_user("other")
    con = _make_convention()
    entry = ArtistEntry.objects.create(convention=con, created_by=owner, name="Orig Studio")
    p1 = ArtistPhoto.objects.create(artist=entry, image=_make_test_image("1.png"), order=0)
    entry.cover_photo = p1
    entry.photos_count = 1
    entry.save()

    other_client = APIClient()
    other_client.force_authenticate(user=other)
    assert (
        other_client.patch(
            f"/api/v1/artist-alley/{entry.id}/",
            data={"name": "Hijacked"},
            format="json",
        ).status_code
        == status.HTTP_403_FORBIDDEN
    )
    assert (
        other_client.delete(f"/api/v1/artist-alley/{entry.id}/").status_code
        == status.HTTP_403_FORBIDDEN
    )

    owner_client = APIClient()
    owner_client.force_authenticate(user=owner)
    patch_resp = owner_client.patch(
        f"/api/v1/artist-alley/{entry.id}/",
        data={
            "name": "Updated Studio",
            "table_number": "B-09",
            "delete_photo_ids": str(p1.id),
            "photos": [_make_test_image("2.png")],
        },
        format="multipart",
    )
    assert patch_resp.status_code == status.HTTP_200_OK
    entry.refresh_from_db()
    assert entry.name == "Updated Studio"
    assert entry.table_number == "B-09"
    assert entry.photos_count == 1
    assert not ArtistPhoto.objects.filter(id=p1.id).exists()

    del_resp = owner_client.delete(f"/api/v1/artist-alley/{entry.id}/")
    assert del_resp.status_code == status.HTTP_204_NO_CONTENT
    assert not ArtistEntry.objects.filter(id=entry.id).exists()


def test_artist_unmount_flags() -> None:
    user = _make_user("user")
    con = _make_convention()
    entry = ArtistEntry.objects.create(convention=con, created_by=user, name="Hidden Booth")

    client = APIClient()
    con.unmount_artist_alley = True
    con.save()
    assert client.get(f"/api/v1/conventions/{con.slug}/artist-alley/").data["results"] == []
    assert client.get(f"/api/v1/artist-alley/{entry.id}/").status_code == status.HTTP_404_NOT_FOUND

    con.unmount_artist_alley = False
    con.save()
    settings = ArtistAlleySetting.get_settings()
    settings.unmount_all_artist_alley = True
    settings.save()
    assert client.get(f"/api/v1/conventions/{con.slug}/artist-alley/").data["results"] == []


def test_artist_comments_and_guest_sync() -> None:
    owner = _make_user("owner")
    commenter = _make_user("commenter")
    con = _make_convention()
    entry = ArtistEntry.objects.create(convention=con, created_by=owner, name="Comment Booth")

    client = APIClient()
    client.force_authenticate(user=commenter)

    # Create comment
    c_resp = client.post(
        f"/api/v1/artist-alley/{entry.id}/comments/",
        data={"body": "Love your charms!"},
        format="json",
    )
    assert c_resp.status_code == status.HTTP_201_CREATED
    assert Comment.objects.filter(artist=entry).count() == 1

    list_resp = client.get(f"/api/v1/artist-alley/{entry.id}/comments/")
    assert list_resp.status_code == status.HTTP_200_OK
    assert len(list_resp.data) == 1
    assert list_resp.data[0]["body"] == "Love your charms!"

    # Unmount artist comments sitewide
    c_settings = CommentSetting.get_settings()
    c_settings.unmount_all_artist_comments = True
    c_settings.save()
    assert client.get(f"/api/v1/artist-alley/{entry.id}/comments/").data == []

    # Guest save sync
    sync_resp = client.post(
        "/api/v1/auth/sync-saves/",
        data={"artist_ids": [entry.id, 999999]},
        format="json",
    )
    assert sync_resp.status_code == status.HTTP_200_OK
    assert sync_resp.data["added_artists"] == 1
    assert ArtistFavorite.objects.filter(user=commenter, artist=entry).exists()


def test_artist_templates_crud_limit_and_apply() -> None:
    owner = _make_user("tpl_owner")
    other = _make_user("tpl_other")
    con = _make_convention("con-tpl")

    client = APIClient()
    client.force_authenticate(user=owner)

    # Create template with cover, infographic, and 2 photos
    create_resp = client.post(
        "/api/v1/artist-alley/templates/",
        data={
            "template_name": "Main Setup",
            "name": "Miku Studio",
            "description": "Prints and charms",
            "tags": '["Prints", "Charms"]',
            "social_links": '{"website": "https://miku.example.com"}',
            "cover_layout": "poster",
            "cover_image": _make_test_image("cover.png"),
            "infographics": [_make_test_image("info1.png")],
            "photos": [_make_test_image("p1.png"), _make_test_image("p2.png")],
            "captions": '["Keychain", "Print"]',
        },
        format="multipart",
    )
    assert create_resp.status_code == status.HTTP_201_CREATED
    tpl_id = create_resp.data["id"]
    assert create_resp.data["template_name"] == "Main Setup"
    assert create_resp.data["photos_count"] == 2
    assert create_resp.data["infographics_count"] == 1
    assert create_resp.data["cover_image"] is not None

    photo_ids = [p["id"] for p in create_resp.data["photos"]]
    info_ids = [i["id"] for i in create_resp.data["infographics"]]

    # Other user cannot read/modify/delete
    other_client = APIClient()
    other_client.force_authenticate(user=other)
    assert other_client.get(f"/api/v1/artist-alley/templates/{tpl_id}/").status_code == 404

    # Apply template when creating a new convention entry (keeping only photo[0] with updated caption)
    entry_resp = client.post(
        f"/api/v1/conventions/{con.slug}/artist-alley/",
        data={
            "name": "Miku Studio",
            "table_number": "A-12",
            "location": "Hall B",
            "description": "Prints and charms",
            "tags": '["Prints", "Charms"]',
            "cover_layout": "poster",
            "template_id": str(tpl_id),
            "template_keep_cover": "true",
            "template_infographic_ids": str(info_ids[0]),
            "template_photo_ids": str(photo_ids[0]),
            "template_photo_captions": f'{{"{photo_ids[0]}": "Updated Keychain"}}',
        },
        format="multipart",
    )
    assert entry_resp.status_code == status.HTTP_201_CREATED
    new_entry = ArtistEntry.objects.get(id=entry_resp.data["id"])
    assert bool(new_entry.cover_image)
    assert new_entry.infographics.count() == 1
    assert new_entry.photos.count() == 1
    assert new_entry.photos.first().caption == "Updated Keychain"

    # Enforce max 5 templates per user
    for i in range(2, 6):
        r = client.post(
            "/api/v1/artist-alley/templates/",
            data={"template_name": f"Tpl {i}", "name": f"Studio {i}"},
            format="multipart",
        )
        assert r.status_code == status.HTTP_201_CREATED

    sixth = client.post(
        "/api/v1/artist-alley/templates/",
        data={"template_name": "Tpl 6", "name": "Studio 6"},
        format="multipart",
    )
    assert sixth.status_code == status.HTTP_400_BAD_REQUEST

    # Delete one template
    del_resp = client.delete(f"/api/v1/artist-alley/templates/{tpl_id}/")
    assert del_resp.status_code == status.HTTP_204_NO_CONTENT
    assert ArtistTemplate.objects.filter(created_by=owner).count() == 4


def test_artist_save_entry_as_template() -> None:
    owner = _make_user("entry_owner")
    other = _make_user("entry_other")
    con = _make_convention("con-clone")

    client = APIClient()
    client.force_authenticate(user=owner)

    entry_resp = client.post(
        f"/api/v1/conventions/{con.slug}/artist-alley/",
        data={
            "name": "Clone Studio",
            "table_number": "B-04",
            "description": "Original booth",
            "tags": '["Stickers"]',
            "cover_image": _make_test_image("cover.png"),
            "photos": [_make_test_image("m1.png")],
            "captions": '["Sticker sheet"]',
        },
        format="multipart",
    )
    assert entry_resp.status_code == status.HTTP_201_CREATED
    entry_id = entry_resp.data["id"]

    anon_client = APIClient()
    assert (
        anon_client.post(
            f"/api/v1/artist-alley/{entry_id}/save-template/",
            data={"template_name": "Anon"},
            format="json",
        ).status_code
        == status.HTTP_401_UNAUTHORIZED
    )

    other_client = APIClient()
    other_client.force_authenticate(user=other)
    other_clone = other_client.post(
        f"/api/v1/artist-alley/{entry_id}/save-template/",
        data={"template_name": "Inspo Setup"},
        format="json",
    )
    assert other_clone.status_code == status.HTTP_201_CREATED
    assert ArtistTemplate.objects.filter(created_by=other).count() == 1

    clone_resp = client.post(
        f"/api/v1/artist-alley/{entry_id}/save-template/",
        data={"template_name": "Cloned Setup"},
        format="json",
    )
    assert clone_resp.status_code == status.HTTP_201_CREATED
    assert clone_resp.data["template_name"] == "Cloned Setup"
    assert clone_resp.data["name"] == "Clone Studio"
    assert clone_resp.data["cover_image"] is not None
    assert clone_resp.data["photos_count"] == 1
    assert clone_resp.data["photos"][0]["caption"] == "Sticker sheet"
