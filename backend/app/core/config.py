"""Application settings, loaded from environment variables (or a local .env file)."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_PLACEHOLDER_SECRETS = {"", "change-me", "changeme", "secret", "your-secret-key"}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ENVIRONMENT: Literal["development", "production", "test"] = "development"
    DATABASE_URL: str
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, ge=1, le=60 * 24 * 7)
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Uploads
    MAX_UPLOAD_MB: int = Field(default=10, ge=1, le=50)
    MAX_IMAGE_PIXELS: int = Field(default=25_000_000, ge=1_000_000)  # protects against decompression bombs

    # Private storage for shared files: "local" (a folder) or "supabase" (private Storage bucket).
    STORAGE_BACKEND: Literal["local", "supabase"] = "local"
    STORAGE_DIR: str = "./storage"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""  # server-side only! never put this in the frontend
    SUPABASE_BUCKET: str = "ciphervault-private"
    # Optional separate key (base64, 32 bytes) for encrypting stored files. If empty, one is derived from JWT_SECRET_KEY.
    FILE_ENCRYPTION_KEY: str = ""

    # Rate limiting (in-memory, per server process)
    RATE_LIMIT_ENABLED: bool = True

    @field_validator("DATABASE_URL")
    @classmethod
    def _normalise_database_url(cls, value: str) -> str:
        """Accept the plain `postgresql://` URL that Supabase/Render give you and
        make SQLAlchemy use the modern psycopg (v3) driver."""
        value = value.strip()
        if value.startswith("postgres://"):
            value = "postgresql://" + value[len("postgres://"):]
        if value.startswith("postgresql://"):
            value = "postgresql+psycopg://" + value[len("postgresql://"):]
        return value

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def _check_secret(cls, value: str) -> str:
        if value.strip().lower() in _PLACEHOLDER_SECRETS or len(value) < 32:
            raise ValueError(
                "JWT_SECRET_KEY must be set to a random string of at least 32 characters. "
                'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(64))"'
            )
        return value

    @model_validator(mode="after")
    def _production_rules(self) -> "Settings":
        if self.ENVIRONMENT == "production" and "*" in self.cors_origin_list:
            raise ValueError("CORS_ORIGINS must list explicit frontend URLs in production (no '*').")
        if self.STORAGE_BACKEND == "supabase" and not (self.SUPABASE_URL and self.SUPABASE_SERVICE_KEY):
            raise ValueError("STORAGE_BACKEND=supabase needs SUPABASE_URL and SUPABASE_SERVICE_KEY.")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_MB * 1024 * 1024

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT == "production"

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
