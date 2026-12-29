"""Django settings for config project."""

from datetime import timedelta
from pathlib import Path

import environ
from django.core.exceptions import ImproperlyConfigured
from django.urls import reverse_lazy

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env(
    DEBUG=(bool, True),
    MAINTENANCE_MODE=(bool, False),
    ALLOWED_HOSTS=(list, ["localhost", "127.0.0.1", "[::1]"]),
    CORS_ALLOWED_ORIGINS=(
        list,
        ["http://localhost:3000", "http://127.0.0.1:3000"],
    ),
    ACCESS_TOKEN_EXPIRE_MINUTES=(int, 60 * 24),
    REFRESH_TOKEN_EXPIRE_DAYS=(int, 30),
)
environ.Env.read_env(BASE_DIR / ".env")

# Security
_DEV_SECRET_KEY = "dev-secret-change-me-to-32-plus-bytes-e4a1f9c2"
SECRET_KEY = env(
    "DJANGO_SECRET_KEY",
    default=_DEV_SECRET_KEY,
)
DEBUG = env("DEBUG")
MAINTENANCE_MODE = env("MAINTENANCE_MODE")
ALLOWED_HOSTS = env("ALLOWED_HOSTS")
if not DEBUG:
    if SECRET_KEY == _DEV_SECRET_KEY:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set when DEBUG is False.")
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    USE_X_FORWARDED_HOST = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

# Application definition
INSTALLED_APPS = [
    # Unfold (must precede django.contrib.admin)
    "unfold",
    "unfold.contrib.filters",
    "unfold.contrib.forms",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.messages",
    "django.contrib.sessions",
    "django.contrib.sites",
    "django.contrib.staticfiles",
    # Third-party
    "allauth",
    "allauth.account",
    "allauth.socialaccount",
    "allauth.socialaccount.providers.discord",
    "allauth.socialaccount.providers.google",
    "corsheaders",
    "django_quill",
    "imagekit",
    "rest_framework",
    "storages",
    "whitenoise.runserver_nostatic",
    # Local
    "accounts",
    "artist_alley",
    "comments",
    "conventions",
    "freebies",
    "meetups",
    "notifications",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "config.middleware.MaintenanceModeMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "accounts.middleware.AdminLoginRateLimitMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Database
DATABASES = {
    "default": {
        **env.db(
            "DATABASE_URL",
            default="postgres://conmeet:conmeet@localhost:5433/conmeet",
        ),
        "CONN_MAX_AGE": 60,
        "CONN_HEALTH_CHECKS": True,
    }
}

# Auth
AUTH_USER_MODEL = "accounts.User"
AUTHENTICATION_BACKENDS = [
    "django.contrib.auth.backends.ModelBackend",
    "allauth.account.auth_backends.AuthenticationBackend",
]
AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

# Internationalization
LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

# Static files (admin, allauth css)
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "static"]

# Media / Cloudflare R2 (S3-compatible)
# Default to local FileSystemStorage in dev (DEBUG=True) unless USE_R2=true is explicitly set.
USE_R2 = env.bool("USE_R2", default=not DEBUG)
AWS_ACCESS_KEY_ID = env("R2_ACCESS_KEY_ID", default=None)
AWS_SECRET_ACCESS_KEY = env("R2_SECRET_ACCESS_KEY", default=None)
AWS_STORAGE_BUCKET_NAME = env("R2_BUCKET_PUBLIC", default="conmeet-media")
AWS_S3_ENDPOINT_URL = env("R2_ENDPOINT_URL", default=None)
AWS_S3_REGION_NAME = env("R2_REGION_NAME", default="auto")
AWS_S3_SIGNATURE_VERSION = "s3v4"
AWS_S3_ADDRESSING_STYLE = "path"
AWS_S3_FILE_OVERWRITE = False
AWS_S3_OBJECT_PARAMETERS = {"CacheControl": "max-age=86400"}
raw_r2_public_url = env("R2_PUBLIC_URL", default=None)
if raw_r2_public_url:
    AWS_S3_CUSTOM_DOMAIN = (
        raw_r2_public_url.replace("https://", "").replace("http://", "").strip("/")
    )
else:
    AWS_S3_CUSTOM_DOMAIN = None
AWS_QUERYSTRING_AUTH = False
AWS_DEFAULT_ACL = None
USE_R2_STORAGE = bool(USE_R2 and AWS_ACCESS_KEY_ID)
MEDIA_URL = (
    f"https://{AWS_S3_CUSTOM_DOMAIN}/" if (USE_R2_STORAGE and AWS_S3_CUSTOM_DOMAIN) else "/media/"
)
MEDIA_ROOT = BASE_DIR / "media"
STORAGES = {
    "default": {
        "BACKEND": (
            "config.storage.R2Storage"
            if USE_R2_STORAGE
            else "django.core.files.storage.FileSystemStorage"
        ),
    },
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
            if not DEBUG
            else "django.contrib.staticfiles.storage.StaticFilesStorage"
        ),
    },
}

# Email / allauth
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
SITE_ID = 1
ACCOUNT_EMAIL_VERIFICATION = "none"
ACCOUNT_LOGIN_METHODS = {"email"}
ACCOUNT_SIGNUP_FIELDS = ["email*"]
LOGIN_REDIRECT_URL = "/"
SOCIALACCOUNT_ADAPTER = "accounts.adapters.CustomSocialAccountAdapter"
ACCOUNT_ADAPTER = "accounts.adapters.CustomAccountAdapter"
SOCIALACCOUNT_LOGIN_ON_GET = True
SOCIALACCOUNT_EMAIL_AUTHENTICATION = True
SOCIALACCOUNT_EMAIL_AUTHENTICATION_AUTO_CONNECT = True

# DRF + SimpleJWT
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.AllowAny",),
    "DEFAULT_THROTTLE_CLASSES": (
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ),
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/min",
        "user": "300/min",
        "contact": "5/hour",
        "convention_request": "5/hour",
        "reports": "10/hour",
    },
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=env("ACCESS_TOKEN_EXPIRE_MINUTES")),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=env("REFRESH_TOKEN_EXPIRE_DAYS")),
    "ROTATE_REFRESH_TOKENS": False,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": SECRET_KEY,
    "AUTH_HEADER_TYPES": ("Bearer",),
}

# CORS
CORS_ALLOWED_ORIGINS = env("CORS_ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = [
    o.rstrip("/")
    for o in env.list("CSRF_TRUSTED_ORIGINS", default=CORS_ALLOWED_ORIGINS)
]

# Cache / Redis (placeholder for Phase 4 SSE + pub/sub; falls back to LocMemCache if REDIS_URL is unset)
REDIS_URL = env("REDIS_URL", default="")
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        }
    }

# Frontend (used by the OAuth callback redirect)
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:3000")

# Logging
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
}

# Django Unfold Configuration
UNFOLD = {
    "SITE_TITLE": "conmeet Admin",
    "SITE_HEADER": "conmeet",
    "SITE_URL": FRONTEND_URL,
    "SHOW_HISTORY": True,
    "SHOW_VIEW_ON_SITE": True,
    "COLORS": {
        "primary": {
            "50": "#f0fdfa",
            "100": "#ccfbf1",
            "200": "#99f6e4",
            "300": "#5eead4",
            "400": "#2dd4bf",
            "500": "#14b8a6",
            "600": "#137a7f",
            "700": "#0f5f63",
            "800": "#115e59",
            "900": "#134e4a",
            "950": "#042f2e",
        },
    },
    "DASHBOARD_CALLBACK": "config.admin_dashboard.dashboard_callback",
    "TABS": [
        {
            "models": [
                "conventions.conventionrequest",
                "meetups.meetupdeletionrequest",
                "accounts.contactmessage",
            ],
            "items": [
                {
                    "title": "Convention Requests",
                    "link": reverse_lazy("admin:conventions_conventionrequest_changelist"),
                },
                {
                    "title": "Meetup Deletion Requests",
                    "link": reverse_lazy("admin:meetups_meetupdeletionrequest_changelist"),
                },
                {
                    "title": "Contact Messages",
                    "link": reverse_lazy("admin:accounts_contactmessage_changelist"),
                },
            ],
        },
    ],
    "SIDEBAR": {
        "show_search": True,
        "show_all_applications": False,
        "navigation": [
            {
                "title": "Requests",
                "separator": False,
                "badge": "config.admin_dashboard.total_pending_requests_badge",
                "items": [
                    {
                        "title": "Convention Requests",
                        "icon": "pending_actions",
                        "link": reverse_lazy("admin:conventions_conventionrequest_changelist"),
                        "badge": "config.admin_dashboard.pending_convention_requests_badge",
                        "badge_variant": "warning",
                    },
                    {
                        "title": "Meetup Deletion Requests",
                        "icon": "delete_sweep",
                        "link": reverse_lazy("admin:meetups_meetupdeletionrequest_changelist"),
                        "badge": "config.admin_dashboard.pending_meetup_deletions_badge",
                        "badge_variant": "danger",
                    },
                    {
                        "title": "Contact Messages",
                        "icon": "mail",
                        "link": reverse_lazy("admin:accounts_contactmessage_changelist"),
                        "badge": "config.admin_dashboard.pending_contact_messages_badge",
                        "badge_variant": "info",
                    },
                    {
                        "title": "User Reports",
                        "icon": "flag",
                        "link": reverse_lazy("admin:accounts_report_changelist"),
                        "badge": "config.admin_dashboard.pending_reports_badge",
                        "badge_variant": "danger",
                    },
                ],
            },
            {
                "title": "Conventions",
                "separator": True,
                "items": [
                    {
                        "title": "Conventions",
                        "icon": "event",
                        "link": reverse_lazy("admin:conventions_convention_changelist"),
                    },
                    {
                        "title": "Convention Maps",
                        "icon": "map",
                        "link": reverse_lazy("admin:conventions_conventionmap_changelist"),
                    },
                    {
                        "title": "Map Pins",
                        "icon": "location_on",
                        "link": reverse_lazy("admin:conventions_conventionmappin_changelist"),
                    },
                ],
            },
            {
                "title": "Meetups",
                "separator": True,
                "items": [
                    {
                        "title": "Meetups",
                        "icon": "groups",
                        "link": reverse_lazy("admin:meetups_meetup_changelist"),
                    },
                    {
                        "title": "Meetup Cover Photos",
                        "icon": "image",
                        "link": reverse_lazy("admin:meetups_meetupcoverphoto_changelist"),
                    },
                    {
                        "title": "Meetup Settings",
                        "icon": "tune",
                        "link": reverse_lazy("admin:meetups_meetupsetting_changelist"),
                    },
                ],
            },
            {
                "title": "Albums",
                "separator": True,
                "items": [
                    {
                        "title": "Albums",
                        "icon": "photo_library",
                        "link": reverse_lazy("admin:meetups_meetupalbum_changelist"),
                    },
                    {
                        "title": "Album Photos",
                        "icon": "photo",
                        "link": reverse_lazy("admin:meetups_meetupphoto_changelist"),
                    },
                ],
            },
            {
                "title": "Freebies & Vendors",
                "separator": True,
                "items": [
                    {
                        "title": "Vendors",
                        "icon": "storefront",
                        "link": reverse_lazy("admin:freebies_vendor_changelist"),
                    },
                    {
                        "title": "Freebies",
                        "icon": "redeem",
                        "link": reverse_lazy("admin:freebies_freebie_changelist"),
                    },
                    {
                        "title": "Freebie Photos",
                        "icon": "photo",
                        "link": reverse_lazy("admin:freebies_freebiephoto_changelist"),
                    },
                    {
                        "title": "Claimed Freebies",
                        "icon": "assignment_turned_in",
                        "link": reverse_lazy("admin:freebies_userfreebie_changelist"),
                    },
                    {
                        "title": "Freebie Settings",
                        "icon": "tune",
                        "link": reverse_lazy("admin:freebies_freebiesetting_changelist"),
                    },
                ],
            },
            {
                "title": "Artist Alley",
                "separator": True,
                "items": [
                    {
                        "title": "Artist Entries",
                        "icon": "palette",
                        "link": reverse_lazy("admin:artist_alley_artistentry_changelist"),
                    },
                    {
                        "title": "Artist Photos",
                        "icon": "photo",
                        "link": reverse_lazy("admin:artist_alley_artistphoto_changelist"),
                    },
                    {
                        "title": "Artist Infographics",
                        "icon": "menu_book",
                        "link": reverse_lazy("admin:artist_alley_artistinfographic_changelist"),
                    },
                    {
                        "title": "Artist Templates",
                        "icon": "bookmark_added",
                        "link": reverse_lazy("admin:artist_alley_artisttemplate_changelist"),
                    },
                    {
                        "title": "Artist Alley Settings",
                        "icon": "tune",
                        "link": reverse_lazy("admin:artist_alley_artistalleysetting_changelist"),
                    },
                ],
            },
            {
                "title": "Community",
                "separator": True,
                "items": [
                    {
                        "title": "Comments",
                        "icon": "chat",
                        "link": reverse_lazy("admin:comments_comment_changelist"),
                    },
                    {
                        "title": "Comment Settings",
                        "icon": "tune",
                        "link": reverse_lazy("admin:comments_commentsetting_changelist"),
                    },
                    {
                        "title": "Notifications",
                        "icon": "notifications",
                        "link": reverse_lazy("admin:notifications_notification_changelist"),
                    },
                ],
            },
            {
                "title": "Users & Access",
                "separator": True,
                "items": [
                    {
                        "title": "Users",
                        "icon": "person",
                        "link": reverse_lazy("admin:accounts_user_changelist"),
                    },
                    {
                        "title": "Email Addresses",
                        "icon": "mail",
                        "link": reverse_lazy("admin:account_emailaddress_changelist"),
                    },
                    {
                        "title": "Social Accounts",
                        "icon": "account_tree",
                        "link": reverse_lazy("admin:socialaccount_socialaccount_changelist"),
                    },
                    {
                        "title": "Login Attempts",
                        "icon": "security",
                        "link": reverse_lazy("admin:accounts_loginattempt_changelist"),
                        "badge": "config.admin_dashboard.failed_logins_24h_badge",
                        "badge_variant": "danger",
                    },
                ],
            },
        ],
    },
}
