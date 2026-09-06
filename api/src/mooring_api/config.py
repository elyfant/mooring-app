"""Application settings, loaded from environment / `.env`.

See `.env.example` for the full list and local-dev defaults.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    # --- database ---------------------------------------------------------
    database_url: str = "postgresql+psycopg://mooring:mooring@localhost:5434/mooring"

    # --- rate limiting ---------------------------------------------------
    ratelimit_storage_uri: str = "memory://"
    redis_url: str = "redis://localhost:6381/0"

    # --- auth ----------------------------------------------------------
    jwt_secret: str = "dev-secret-not-for-production-change-me-please"
    jwt_algorithm: str = "HS256"
    jwt_expires_minutes: int = 60 * 24 * 7
    email_verify_ttl_hours: int = 24
    password_reset_ttl_hours: int = 1

    # --- email ---------------------------------------------------------
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_starttls: bool = False
    mail_from: str = "Mooring Designer <noreply@mooring.local>"

    # --- misc --------------------------------------------------------
    app_base_url: str = "http://localhost:3000"
    cors_origins: list[str] = ["http://localhost:3000"]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
