"""API v1 URL patterns (aggregated so config/urls.py stays tiny)."""

from accounts.views import (
    ContactMessageCreateView,
    LogoutView,
    MeView,
    ProviderConnectRedirectView,
    ProviderLinkStartView,
    ProviderUnlinkView,
    PublicUserProfileView,
    ReportCreateView,
    health,
)
from accounts.views_sync import SyncGuestSavesView
from artist_alley.views import (
    ArtistAlleySettingsView,
    ArtistDetailView,
    ArtistFavoriteToggleView,
    ArtistSaveAsTemplateView,
    ArtistTemplateDetailView,
    ArtistTemplateListCreateView,
    ConventionArtistListCreateView,
)
from comments.views import (
    AlbumCommentListCreateView,
    ArtistCommentListCreateView,
    CommentDeleteView,
    CommentSettingsView,
    CommentThreadView,
    MeetupCommentListCreateView,
)
from conventions.views import (
    ConventionDetailView,
    ConventionListView,
    ConventionMapPinView,
    ConventionRequestCreateView,
)
from django.urls import include, path
from freebies.views import (
    FreebieClaimToggleView,
    FreebieDetailView,
    FreebieListCreateView,
    FreebieSaveToggleView,
    FreebieSettingsView,
    VendorListView,
)
from meetups.views import (
    AlbumDetailView,
    AlbumFavoriteToggleView,
    AlbumLikeToggleView,
    ConventionMeetupListCreateView,
    MeetupAlbumListCreateView,
    MeetupDeletionRequestCreateView,
    MeetupDetailView,
    MeetupGoingToggleView,
    MeetupSaveToggleView,
    MeetupSettingsView,
    PhotoLikeToggleView,
)
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path("health/", health, name="health"),
    path("contact/", ContactMessageCreateView.as_view(), name="contact-create"),
    path("reports/", ReportCreateView.as_view(), name="report-create"),
    path("users/<str:identifier>/", PublicUserProfileView.as_view(), name="public-user-profile"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("auth/providers/link/", ProviderLinkStartView.as_view(), name="provider-link-start"),
    path("auth/providers/connect/", ProviderConnectRedirectView.as_view(), name="provider-connect"),
    path(
        "auth/providers/<str:provider>/",
        ProviderUnlinkView.as_view(),
        name="provider-unlink",
    ),
    path("auth/sync-saves/", SyncGuestSavesView.as_view(), name="sync-guest-saves"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("conventions/", ConventionListView.as_view(), name="convention-list"),
    path(
        "conventions/requests/",
        ConventionRequestCreateView.as_view(),
        name="convention-request-create",
    ),
    path("conventions/<slug:slug>/", ConventionDetailView.as_view(), name="convention-detail"),
    path(
        "conventions/<slug:slug>/map-pin/",
        ConventionMapPinView.as_view(),
        name="convention-map-pin",
    ),
    path(
        "conventions/<slug:slug>/meetups/",
        ConventionMeetupListCreateView.as_view(),
        name="convention-meetup-list",
    ),
    path(
        "conventions/<slug:slug>/artist-alley/",
        ConventionArtistListCreateView.as_view(),
        name="convention-artist-list",
    ),
    path("artist-alley/settings/", ArtistAlleySettingsView.as_view(), name="artist-alley-settings"),
    path("artist-alley/templates/", ArtistTemplateListCreateView.as_view(), name="artist-template-list"),
    path(
        "artist-alley/templates/<int:pk>/",
        ArtistTemplateDetailView.as_view(),
        name="artist-template-detail",
    ),
    path("artist-alley/<str:pk>/", ArtistDetailView.as_view(), name="artist-detail"),
    path(
        "artist-alley/<str:pk>/favorite/",
        ArtistFavoriteToggleView.as_view(),
        name="artist-favorite",
    ),
    path(
        "artist-alley/<str:pk>/save-template/",
        ArtistSaveAsTemplateView.as_view(),
        name="artist-save-template",
    ),
    path("meetups/settings/", MeetupSettingsView.as_view(), name="meetup-settings"),
    path("meetups/<str:pk>/", MeetupDetailView.as_view(), name="meetup-detail"),
    path("meetups/<str:pk>/save/", MeetupSaveToggleView.as_view(), name="meetup-save"),
    path("meetups/<str:pk>/going/", MeetupGoingToggleView.as_view(), name="meetup-going"),
    path(
        "meetups/<str:pk>/request-deletion/",
        MeetupDeletionRequestCreateView.as_view(),
        name="meetup-request-deletion",
    ),
    path(
        "meetups/<str:meetup_id>/albums/",
        MeetupAlbumListCreateView.as_view(),
        name="meetup-album-list",
    ),
    path("albums/<int:pk>/", AlbumDetailView.as_view(), name="album-detail"),
    path("albums/<int:pk>/like/", AlbumLikeToggleView.as_view(), name="album-like"),
    path("albums/<int:pk>/favorite/", AlbumFavoriteToggleView.as_view(), name="album-favorite"),
    path("photos/<int:pk>/like/", PhotoLikeToggleView.as_view(), name="photo-like"),
    path("freebies/settings/", FreebieSettingsView.as_view(), name="freebie-settings"),
    path("freebies/", FreebieListCreateView.as_view(), name="freebie-list"),
    path("freebies/<int:pk>/", FreebieDetailView.as_view(), name="freebie-detail"),
    path("freebies/<int:pk>/save/", FreebieSaveToggleView.as_view(), name="freebie-save"),
    path("freebies/<int:pk>/claim/", FreebieClaimToggleView.as_view(), name="freebie-claim"),
    path("vendors/", VendorListView.as_view(), name="vendor-list"),
    # Comments
    path("comments/settings/", CommentSettingsView.as_view(), name="comment-settings"),
    path(
        "meetups/<str:meetup_id>/comments/",
        MeetupCommentListCreateView.as_view(),
        name="meetup-comment-list-create",
    ),
    path(
        "albums/<int:album_id>/comments/",
        AlbumCommentListCreateView.as_view(),
        name="album-comment-list-create",
    ),
    path(
        "artist-alley/<str:artist_id>/comments/",
        ArtistCommentListCreateView.as_view(),
        name="artist-comment-list-create",
    ),
    path("comments/<int:pk>/", CommentDeleteView.as_view(), name="comment-delete"),
    path("comments/<int:pk>/thread/", CommentThreadView.as_view(), name="comment-thread"),
    # Notifications
    path("notifications/", include("notifications.urls")),
]
