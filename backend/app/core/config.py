"""Application configuration loaded from environment variables."""

from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "FinSight AI 2.0"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"

    # Set DATABASE_URL in .env for PostgreSQL (e.g. postgresql+psycopg://user:pass@localhost:5432/finsight_db)
    database_url: str = "sqlite:///./finsight_app.db"
    secret_key: str = "finsight-dev-secret-change-in-production-32chars"
    role_passcode_manager: str = "FINSIGHT-MGR-2026"
    role_passcode_data_scientist: str = "FINSIGHT-DS-2026"
    access_token_expire_minutes: int = 720
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    max_upload_size_mb: float = 50.0

    artifacts_dir: Path = Path("artifacts/models")
    uploads_dir: Path = Path("data/uploads")

    # Configurable risk band thresholds
    risk_low_max: float = 0.20
    risk_medium_max: float = 0.55

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
