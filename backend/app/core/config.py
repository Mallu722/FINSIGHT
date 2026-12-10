"""Application configuration loaded from environment variables."""

from __future__ import annotations

from pathlib import Path
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "FinSight AI 2.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    # Set DATABASE_URL in .env for PostgreSQL (supports postgres://, postgresql://, or postgresql+psycopg://)
    database_url: str = "sqlite:///./finsight_app.db"
    secret_key: str = "finsight-dev-secret-change-in-production-32chars"
    role_passcode_manager: str = "FINSIGHT-MGR-2026"
    role_passcode_data_scientist: str = "FINSIGHT-DS-2026"
    access_token_expire_minutes: int = 720
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    cors_origin_regex: str | None = None
    max_upload_size_mb: float = 50.0

    artifacts_dir: Path = Path("artifacts/models")
    uploads_dir: Path = Path("data/uploads")

    # Configurable risk band thresholds
    risk_low_max: float = 0.20
    risk_medium_max: float = 0.55

    @field_validator("database_url", mode="before")
    @classmethod
    def _normalize_postgres_scheme(cls, value: str) -> str:
        """Ensure cloud Postgres URLs (postgres:// / postgresql://) use psycopg v3 driver."""
        url = str(value).strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg://" + url[len("postgresql://") :]
        return url

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
