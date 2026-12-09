from datetime import date, timedelta
from typing import Any

import pytest
from conventions.models import Convention
from django.contrib.auth import get_user_model
from freebies.models import Freebie, UserFreebie, Vendor
from rest_framework import status
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


def _authed_client(user: Any) -> APIClient:
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def _make_con(name: str = "Anime NYC", slug: str = "anime-nyc") -> Convention:
    today = date.today()
    return Convention.objects.create(
        name=name,
        slug=slug,
        city="New York",
        country="USA",
        starts_at=today + timedelta(days=10),
        ends_at=today + timedelta(days=13),
    )


def _make_freebie(
    name: str = "Hoyo Sticker Pack",
    vendor_name: str = "HoYoverse",
    con: Convention | None = None,
    location: str = "Booth #100",
    requirements: str = "Follow on X",
    created_by: Any = None,
) -> Freebie:
    vendor, _ = Vendor.objects.get_or_create(name=vendor_name)
    return Freebie.objects.create(
        name=name,
        vendor=vendor,
        convention=con,
        location=location,
        requirements=requirements,
        created_by=created_by,
    )


def test_list_freebies_public() -> None:
    con = _make_con()
    freebie = _make_freebie(con=con)

    client = APIClient()
    resp = client.get("/api/v1/freebies/")

    assert resp.status_code == status.HTTP_200_OK
    payload = resp.json()
    assert payload["count"] == 1
    assert payload["next"] is None
    data = payload["results"]
    assert len(data) == 1
    item = data[0]
    assert item["id"] == freebie.id
    assert item["name"] == "Hoyo Sticker Pack"
    assert item["vendor"]["name"] == "HoYoverse"
    assert item["convention_slug"] == "anime-nyc"
    assert item["is_saved"] is False
    assert item["is_claimed"] is False
    assert item["save_count"] == 0


def test_list_freebies_pagination() -> None:
    con = _make_con()
    for i in range(3):
        _make_freebie(f"Swag {i}", con=con)

    client = APIClient()
    page1 = client.get(f"/api/v1/freebies/?convention={con.slug}&page=1&page_size=2")
    assert page1.status_code == status.HTTP_200_OK
    p1 = page1.json()
    assert p1["count"] == 3
    assert p1["next"] is not None
    assert len(p1["results"]) == 2

    page2 = client.get(f"/api/v1/freebies/?convention={con.slug}&page=2&page_size=2")
    assert page2.status_code == status.HTTP_200_OK
    p2 = page2.json()
    assert p2["count"] == 3
    assert p2["next"] is None
    assert len(p2["results"]) == 1


def test_filter_freebies_by_convention() -> None:
    con1 = _make_con("Anime NYC", "anime-nyc")
    con2 = _make_con("Anime Expo", "anime-expo")

    _make_freebie(name="NYC Swag", con=con1)
    _make_freebie(name="AX Swag", con=con2)

    client = APIClient()
    resp = client.get("/api/v1/freebies/?convention=anime-nyc")

    assert resp.status_code == status.HTTP_200_OK
    payload = resp.json()
    assert payload["count"] == 1
    assert payload["next"] is None
    data = payload["results"]
    assert len(data) == 1
    assert data[0]["name"] == "NYC Swag"


def test_search_freebies() -> None:
    con = _make_con()
    _make_freebie(name="Special Poster", vendor_name="Kadokawa", con=con, location="Booth 500")
    _make_freebie(name="Keycap", vendor_name="Akko", con=con, location="Booth 800")

    client = APIClient()

    # Search by vendor
    resp = client.get("/api/v1/freebies/?q=kadokawa")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.json()["results"]) == 1
    assert resp.json()["results"][0]["name"] == "Special Poster"

    # Search by location
    resp = client.get("/api/v1/freebies/?q=800")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.json()["results"]) == 1
    assert resp.json()["results"][0]["name"] == "Keycap"


def test_create_freebie_authenticated() -> None:
    user = get_user_model().objects.create_user(username="miku", display_name="Hatsune Miku")
    _make_con("Anime NYC", "anime-nyc")

    client = _authed_client(user)
    payload = {
        "name": "Miku Lanyard",
        "vendor_name": "Crypton",
        "convention_slug": "anime-nyc",
        "location": "Booth 3939",
        "requirements": "Show cosplay",
    }
    resp = client.post("/api/v1/freebies/", payload)

    assert resp.status_code == status.HTTP_201_CREATED
    data = resp.json()
    assert data["name"] == "Miku Lanyard"
    assert data["vendor"]["name"] == "Crypton"
    assert data["convention_slug"] == "anime-nyc"
    assert data["created_by_name"] == "Hatsune Miku"

    freebie = Freebie.objects.get(id=data["id"])
    assert freebie.created_by == user


def test_create_freebie_vendor_case_insensitive() -> None:
    user = get_user_model().objects.create_user(username="rin", display_name="Kagamine Rin")
    _make_con("Anime Expo", "anime-expo")

    client = _authed_client(user)

    # First freebie with Title Case vendor
    payload1 = {
        "name": "Figure Badge",
        "vendor_name": "Good Smile Company",
        "convention_slug": "anime-expo",
    }
    resp1 = client.post("/api/v1/freebies/", payload1)
    assert resp1.status_code == status.HTTP_201_CREATED
    vendor_id = resp1.json()["vendor"]["id"]

    # Second freebie with lowercase vendor name
    payload2 = {
        "name": "Nendoroid Strap",
        "vendor_name": "good smile company",
        "convention_slug": "anime-expo",
    }
    resp2 = client.post("/api/v1/freebies/", payload2)
    assert resp2.status_code == status.HTTP_201_CREATED
    assert resp2.json()["vendor"]["id"] == vendor_id
    assert resp2.json()["vendor"]["name"] == "Good Smile Company"

    # Verify only 1 vendor exists
    assert Vendor.objects.filter(name__iexact="good smile company").count() == 1
    assert Vendor.objects.count() == 1


def test_create_freebie_unauthenticated_fails() -> None:
    client = APIClient()
    resp = client.post(
        "/api/v1/freebies/",
        {"name": "Bad Swag", "vendor_name": "Anon"},
    )
    assert resp.status_code == status.HTTP_401_UNAUTHORIZED


def test_toggle_save() -> None:
    user = get_user_model().objects.create_user(username="ren")
    freebie = _make_freebie()

    client = _authed_client(user)

    # First toggle: save
    resp1 = client.post(f"/api/v1/freebies/{freebie.id}/save/")
    assert resp1.status_code == status.HTTP_200_OK
    assert resp1.json() == {"is_saved": True, "save_count": 1}
    assert UserFreebie.objects.filter(user=user, freebie=freebie).exists()

    # Second toggle: unsave
    resp2 = client.post(f"/api/v1/freebies/{freebie.id}/save/")
    assert resp2.status_code == status.HTTP_200_OK
    assert resp2.json() == {"is_saved": False, "save_count": 0}
    assert not UserFreebie.objects.filter(user=user, freebie=freebie).exists()


def test_toggle_claim() -> None:
    user = get_user_model().objects.create_user(username="len")
    freebie = _make_freebie()

    client = _authed_client(user)

    # First claim: claim = True
    resp1 = client.post(f"/api/v1/freebies/{freebie.id}/claim/")
    assert resp1.status_code == status.HTTP_200_OK
    data1 = resp1.json()
    assert data1["is_claimed"] is True
    assert data1["claimed_at"] is not None

    uf = UserFreebie.objects.get(user=user, freebie=freebie)
    assert uf.claimed is True

    # Second claim: claim = False
    resp2 = client.post(f"/api/v1/freebies/{freebie.id}/claim/")
    assert resp2.status_code == status.HTTP_200_OK
    data2 = resp2.json()
    assert data2["is_claimed"] is False
    assert data2["claimed_at"] is None


def test_filter_saved_and_unclaimed() -> None:
    user = get_user_model().objects.create_user(username="kaito")
    con = _make_con()
    f1 = _make_freebie("Swag 1", con=con)
    f2 = _make_freebie("Swag 2", con=con)
    _make_freebie("Swag 3 (unsaved)", con=con)

    # User saves f1 and f2; claims f2
    UserFreebie.objects.create(user=user, freebie=f1, claimed=False)
    UserFreebie.objects.create(user=user, freebie=f2, claimed=True)

    client = _authed_client(user)

    # Saved filter returns f1 and f2
    resp_saved = client.get(f"/api/v1/freebies/?convention={con.slug}&saved=true")
    assert resp_saved.status_code == status.HTTP_200_OK
    assert {x["name"] for x in resp_saved.json()["results"]} == {"Swag 1", "Swag 2"}

    # Unclaimed filter returns only f1
    resp_unclaimed = client.get(f"/api/v1/freebies/?convention={con.slug}&unclaimed=true")
    assert resp_unclaimed.status_code == status.HTTP_200_OK
    assert [x["name"] for x in resp_unclaimed.json()["results"]] == ["Swag 1"]

    # Claimed filter returns only f2
    resp_claimed = client.get(f"/api/v1/freebies/?convention={con.slug}&claimed=true")
    assert resp_claimed.status_code == status.HTTP_200_OK
    assert [x["name"] for x in resp_claimed.json()["results"]] == ["Swag 2"]


def test_vendor_list_filtered_by_convention() -> None:
    con1 = _make_con("Anime NYC", "anime-nyc")
    con2 = _make_con("Anime Expo", "anime-expo")

    _make_freebie("Item 1", vendor_name="GoodSmile", con=con1)
    _make_freebie("Item 2", vendor_name="Aniplex", con=con2)

    client = APIClient()

    # All vendors
    resp_all = client.get("/api/v1/vendors/")
    assert resp_all.status_code == status.HTTP_200_OK
    assert {v["name"] for v in resp_all.json()} == {"GoodSmile", "Aniplex"}

    # Filtered by con1
    resp_con1 = client.get("/api/v1/vendors/?convention=anime-nyc")
    assert resp_con1.status_code == status.HTTP_200_OK
    assert [v["name"] for v in resp_con1.json()] == ["GoodSmile"]


def test_create_freebie_character_limits_enforced() -> None:
    user = get_user_model().objects.create_user(username="charlie")
    client = _authed_client(user)

    # Name exceeding 60 characters
    resp_name = client.post(
        "/api/v1/freebies/",
        {"name": "A" * 61, "vendor_name": "Valid Vendor"},
    )
    assert resp_name.status_code == status.HTTP_400_BAD_REQUEST
    assert "name" in resp_name.json()

    # Vendor exceeding 50 characters
    resp_vendor = client.post(
        "/api/v1/freebies/",
        {"name": "Valid Name", "vendor_name": "V" * 51},
    )
    assert resp_vendor.status_code == status.HTTP_400_BAD_REQUEST
    assert "vendor_name" in resp_vendor.json()

    # Location exceeding 50 characters
    resp_loc = client.post(
        "/api/v1/freebies/",
        {"name": "Valid Name", "vendor_name": "Valid Vendor", "location": "L" * 51},
    )
    assert resp_loc.status_code == status.HTTP_400_BAD_REQUEST
    assert "location" in resp_loc.json()

    # Requirements exceeding 200 characters
    resp_req = client.post(
        "/api/v1/freebies/",
        {"name": "Valid Name", "vendor_name": "Valid Vendor", "requirements": "R" * 201},
    )
    assert resp_req.status_code == status.HTTP_400_BAD_REQUEST
    assert "requirements" in resp_req.json()

    # Description exceeding 300 characters
    resp_desc = client.post(
        "/api/v1/freebies/",
        {"name": "Valid Name", "vendor_name": "Valid Vendor", "description": "D" * 301},
    )
    assert resp_desc.status_code == status.HTTP_400_BAD_REQUEST
    assert "description" in resp_desc.json()


def test_create_multiple_freebies_same_vendor() -> None:
    user = get_user_model().objects.create_user(username="batcher")
    con = _make_con("Anime NYC", "anime-nyc")
    client = _authed_client(user)

    # Batch simulation: 3 items from same vendor
    items = [
        {"name": "Sticker Sheet", "requirements": "Follow on X", "description": "1 per person"},
        {"name": "Acrylic Standee", "requirements": "Play demo", "description": "Limited 50/day"},
        {"name": "Enamel Pin", "requirements": "Fill survey", "description": "While supplies last"},
    ]

    created_ids = []
    for item in items:
        resp = client.post(
            "/api/v1/freebies/",
            {
                "vendor_name": "Kuro Games",
                "location": "Booth #420",
                "convention_slug": con.slug,
                **item,
            },
        )
        assert resp.status_code == status.HTTP_201_CREATED
        created_ids.append(resp.json()["id"])

    assert len(created_ids) == 3
    # Verify single vendor created
    assert Vendor.objects.filter(name="Kuro Games").count() == 1
    vendor = Vendor.objects.get(name="Kuro Games")
    # Verify all 3 freebies belong to the same vendor and convention
    assert Freebie.objects.filter(vendor=vendor, convention=con).count() == 3


def test_edit_freebie_author_success() -> None:
    user = get_user_model().objects.create_user(username="author1")
    con = _make_con("Anime NYC", "anime-nyc")
    freebie = _make_freebie(
        name="Original Name",
        vendor_name="Old Vendor",
        con=con,
        location="Booth 100",
        requirements="Old Req",
        created_by=user,
    )

    client = _authed_client(user)
    resp = client.patch(
        f"/api/v1/freebies/{freebie.id}/",
        {
            "name": "Updated Name",
            "vendor_name": "New Vendor",
            "location": "Booth 200",
            "requirements": "New Req",
            "description": "New Desc",
        },
    )
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert data["name"] == "Updated Name"
    assert data["vendor"]["name"] == "New Vendor"
    assert data["location"] == "Booth 200"
    assert data["requirements"] == "New Req"
    assert data["description"] == "New Desc"
    assert data["is_owner"] is True


def test_edit_freebie_other_user_forbidden() -> None:
    author = get_user_model().objects.create_user(username="real_author")
    stranger = get_user_model().objects.create_user(username="stranger")
    freebie = _make_freebie(name="Original Name", created_by=author)

    client = _authed_client(stranger)
    resp = client.patch(f"/api/v1/freebies/{freebie.id}/", {"name": "Hacked Name"})
    assert resp.status_code == status.HTTP_403_FORBIDDEN


def test_edit_freebie_unauthenticated_fails() -> None:
    author = get_user_model().objects.create_user(username="some_author")
    freebie = _make_freebie(name="Original Name", created_by=author)

    client = APIClient()
    resp = client.patch(f"/api/v1/freebies/{freebie.id}/", {"name": "Anon Name"})
    assert resp.status_code == status.HTTP_401_UNAUTHORIZED


def test_delete_freebie_author_success() -> None:
    user = get_user_model().objects.create_user(username="deleter")
    freebie = _make_freebie(name="To Delete", created_by=user)
    UserFreebie.objects.create(user=user, freebie=freebie, claimed=False)

    client = _authed_client(user)
    resp = client.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp.status_code == status.HTTP_204_NO_CONTENT
    assert not Freebie.objects.filter(id=freebie.id).exists()
    assert not UserFreebie.objects.filter(freebie_id=freebie.id).exists()


def test_delete_freebie_other_user_forbidden() -> None:
    author = get_user_model().objects.create_user(username="creator")
    stranger = get_user_model().objects.create_user(username="bad_actor")
    freebie = _make_freebie(name="Safe Item", created_by=author)

    client = _authed_client(stranger)
    resp = client.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp.status_code == status.HTTP_403_FORBIDDEN
    assert Freebie.objects.filter(id=freebie.id).exists()


def test_delete_freebie_unauthenticated_fails() -> None:
    author = get_user_model().objects.create_user(username="anon_target")
    freebie = _make_freebie(name="Protected Item", created_by=author)

    client = APIClient()
    resp = client.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp.status_code == status.HTTP_401_UNAUTHORIZED
    assert Freebie.objects.filter(id=freebie.id).exists()


def test_edit_delete_staff_success() -> None:
    author = get_user_model().objects.create_user(username="regular_user")
    staff = get_user_model().objects.create_user(username="admin_user", is_staff=True)
    freebie = _make_freebie(name="Original", created_by=author)

    client = _authed_client(staff)
    # Staff can edit
    resp_edit = client.patch(f"/api/v1/freebies/{freebie.id}/", {"name": "Staff Moderated"})
    assert resp_edit.status_code == status.HTTP_200_OK
    assert resp_edit.json()["name"] == "Staff Moderated"
    assert resp_edit.json()["is_owner"] is False

    # Staff can delete
    resp_del = client.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp_del.status_code == status.HTTP_204_NO_CONTENT
    assert not Freebie.objects.filter(id=freebie.id).exists()


def test_freebie_is_owner_field() -> None:
    author = get_user_model().objects.create_user(username="owner_user")
    other = get_user_model().objects.create_user(username="other_user")
    freebie = _make_freebie(name="Owner Check", created_by=author)

    # When accessed by author
    client_author = _authed_client(author)
    resp1 = client_author.get(f"/api/v1/freebies/{freebie.id}/")
    assert resp1.status_code == status.HTTP_200_OK
    assert resp1.json()["is_owner"] is True

    # When accessed by another user
    client_other = _authed_client(other)
    resp2 = client_other.get(f"/api/v1/freebies/{freebie.id}/")
    assert resp2.status_code == status.HTTP_200_OK
    assert resp2.json()["is_owner"] is False

    # When accessed anonymously
    client_anon = APIClient()
    resp3 = client_anon.get(f"/api/v1/freebies/{freebie.id}/")
    assert resp3.status_code == status.HTTP_200_OK
    assert resp3.json()["is_owner"] is False


def test_freebie_locked_after_convention_ends() -> None:
    from datetime import timedelta
    from django.utils import timezone

    today = timezone.now().date()
    ended_con = Convention.objects.create(
        name="Ended Con",
        slug="ended-con",
        starts_at=today - timedelta(days=3),
        ends_at=today - timedelta(days=1),
    )
    author = get_user_model().objects.create_user(username="ended_author")
    staff = get_user_model().objects.create_user(username="ended_staff", is_staff=True)
    vendor = Vendor.objects.create(name="Ended Vendor")
    freebie = Freebie.objects.create(
        name="Old Freebie",
        vendor=vendor,
        convention=ended_con,
        created_by=author,
    )

    client_author = _authed_client(author)

    # Cannot create after convention ends
    resp_create = client_author.post(
        "/api/v1/freebies/",
        {"name": "Late Freebie", "vendor_name": "Late Vendor", "convention": ended_con.id},
    )
    assert resp_create.status_code == status.HTTP_403_FORBIDDEN

    # Cannot edit after convention ends
    resp_edit = client_author.patch(f"/api/v1/freebies/{freebie.id}/", {"name": "Edited"})
    assert resp_edit.status_code == status.HTTP_403_FORBIDDEN

    # Cannot delete after convention ends
    resp_del = client_author.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp_del.status_code == status.HTTP_403_FORBIDDEN
    assert Freebie.objects.filter(id=freebie.id).exists()

    # Staff can still delete
    client_staff = _authed_client(staff)
    resp_staff_del = client_staff.delete(f"/api/v1/freebies/{freebie.id}/")
    assert resp_staff_del.status_code == status.HTTP_204_NO_CONTENT
    assert not Freebie.objects.filter(id=freebie.id).exists()
