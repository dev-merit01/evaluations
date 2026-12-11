import os
from pathlib import Path
from urllib.parse import urlsplit, unquote

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "local-fictional-rehearsal-only")
DEBUG = os.environ.get("DEBUG", "0") == "1"
ALLOWED_HOSTS = os.environ.get("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver").split(
    ","
)
ROOT_URLCONF = "config.urls"
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
INSTALLED_APPS = ["django.contrib.contenttypes", "django.contrib.sessions", "board"]
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = os.environ.get("COOKIE_SECURE") == "1"
CSRF_COOKIE_SECURE = SESSION_COOKIE_SECURE
USE_TZ = True
TIME_ZONE = "Africa/Harare"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
url = os.environ.get("DATABASE_URL")
if url:
    u = urlsplit(url)
    DATABASES = {
        "default": dict(
            ENGINE="django.db.backends.postgresql",
            NAME=unquote(u.path[1:]),
            USER=unquote(u.username or ""),
            PASSWORD=unquote(u.password or ""),
            HOST=u.hostname or "",
            PORT=u.port or 5432,
        )
    }
else:
    DATABASES = {
        "default": dict(
            ENGINE="django.db.backends.sqlite3", NAME=BASE_DIR / "demo.sqlite3"
        )
    }
