"""
Server-side configuration loader for SplitLang.

Control #1 (Hide API keys): All database credentials, cryptographic keys, and
security flags are loaded strictly from server-side environment variables (.env)
and NEVER bundled into the React frontend.
"""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

from cryptography.fernet import Fernet
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if os.getenv("VERCEL") != "1":
    load_dotenv(PROJECT_ROOT / ".env")

_PLACEHOLDERS = {
    "",
    "REPLACE_WITH_RANDOM_64_HEX_SECRET",
    "REPLACE_WITH_FERNET_KEY",
}

DEFAULT_CORS_ORIGINS = (
    "http://127.0.0.1:8000,http://localhost:8000,http://127.0.0.1:5173,http://localhost:5173"
)


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    db_backend: str
    database_url: str = field(repr=False)
    secret_key: str = field(repr=False)
    data_encryption_key: str = field(repr=False)
    force_https: bool
    cookie_secure: bool
    cookie_samesite: str
    session_ttl_hours: int
    cors_origins: tuple[str, ...]
    login_rate_limit_max: int
    login_rate_limit_window_sec: int
    database_ssl_mode: str = "require"
    database_ssl_ca: str | None = None


def get_cors_origins() -> tuple[str, ...]:
    default = "" if os.getenv("VERCEL") == "1" else DEFAULT_CORS_ORIGINS
    raw = os.getenv("CORS_ORIGINS", default)
    return tuple(origin.strip() for origin in raw.split(",") if origin.strip() not in {"", "*"})


def load_settings(*, allow_ephemeral_keys: bool = True, on_vercel: bool = False) -> Settings:
    db_backend = os.getenv("DB_BACKEND", "postgres").strip().lower()
    database_url = os.getenv("DATABASE_URL", "").strip()
    if db_backend not in {"postgres", "sqlite"}:
        raise RuntimeError("DB_BACKEND must be postgres or sqlite.")
    if on_vercel and (db_backend != "postgres" or not database_url):
        raise RuntimeError("Vercel requires DB_BACKEND=postgres and DATABASE_URL.")

    database_ssl_ca = os.getenv("DATABASE_SSL_CA", "").strip() or None
    database_ssl_mode = os.getenv("DATABASE_SSL_MODE", "require").strip().lower()
    if database_ssl_mode not in {"require", "verify-full", "disable"}:
        raise RuntimeError("DATABASE_SSL_MODE must be require, verify-full, or disable.")
    if database_ssl_ca:
        database_ssl_mode = "verify-full"
    if on_vercel and database_ssl_mode == "disable":
        raise RuntimeError("Vercel requires an encrypted PostgreSQL connection.")

    persistent_db = db_backend == "postgres" and bool(database_url)
    allow_ephemeral_keys = allow_ephemeral_keys and not (on_vercel or persistent_db)
    secret_key = os.getenv("SECRET_KEY", "").strip()
    enc_key = os.getenv("DATA_ENCRYPTION_KEY", "").strip()

    if secret_key in _PLACEHOLDERS:
        if not allow_ephemeral_keys:
            raise RuntimeError("SECRET_KEY is missing or placeholder. Run scripts/generate_secrets.py.")
        secret_key = secrets.token_hex(32)

    if enc_key in _PLACEHOLDERS:
        if not allow_ephemeral_keys:
            raise RuntimeError(
                "DATA_ENCRYPTION_KEY is missing or placeholder. Run scripts/generate_secrets.py."
            )
        enc_key = Fernet.generate_key().decode("ascii")

    samesite = os.getenv("COOKIE_SAMESITE", "lax").strip().lower()
    if samesite not in {"lax", "strict", "none"}:
        samesite = "lax"

    force_https = on_vercel or _env_bool("FORCE_HTTPS", False)
    cookie_secure = on_vercel or _env_bool("COOKIE_SECURE", force_https)
    if persistent_db:
        Fernet(enc_key.encode("ascii"))

    return Settings(
        db_backend=db_backend,
        database_url=database_url,
        secret_key=secret_key,
        data_encryption_key=enc_key,
        force_https=force_https,
        cookie_secure=cookie_secure,
        cookie_samesite=samesite,
        session_ttl_hours=int(os.getenv("SESSION_TTL_HOURS", "12")),
        cors_origins=get_cors_origins(),
        login_rate_limit_max=int(os.getenv("LOGIN_RATE_LIMIT_MAX", "5")),
        login_rate_limit_window_sec=int(os.getenv("LOGIN_RATE_LIMIT_WINDOW_SEC", "300")),
        database_ssl_mode=database_ssl_mode,
        database_ssl_ca=database_ssl_ca,
    )
