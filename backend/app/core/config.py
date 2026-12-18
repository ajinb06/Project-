from functools import lru_cache
from typing import List

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "ResiliNet-SOC API"
    app_env: str = "development"
    api_v1_prefix: str = "/api/v1"
    debug: bool = False

    database_url: str = (
        "postgresql+psycopg://resilinet:change_me@localhost:5432/resilinet_soc"
    )

    jwt_secret_key: str = Field(
        default="dev-insecure-change-me-before-production-32chars",
        min_length=16,
    )
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 60

    cors_origins: List[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )

    wazuh_api_url: str = ""
    wazuh_api_user: str = ""
    wazuh_api_password: str = ""
    wazuh_verify_ssl: bool = True
    wazuh_request_timeout_seconds: float = 10.0

    ingestion_api_key: str = ""

    detection_correlation_window_minutes: int = 30
    detection_incident_alert_threshold: int = 2

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: object) -> List[str]:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        if isinstance(value, list):
            return [str(item).strip() for item in value if str(item).strip()]
        return ["http://localhost:5173"]

    @property
    def is_wazuh_configured(self) -> bool:
        return bool(
            self.wazuh_api_url.strip()
            and self.wazuh_api_user.strip()
            and self.wazuh_api_password.strip()
        )

    def validate_production_security(self) -> None:
        """Fail fast if unsafe placeholder secrets are active in production."""
        if self.app_env.strip().lower() != "production":
            return
        if (
            "dev-insecure" in self.jwt_secret_key
            or "CHANGE_ME" in self.jwt_secret_key
            or len(self.jwt_secret_key) < 32
        ):
            raise RuntimeError(
                "Unsafe JWT_SECRET_KEY in production. Provide a random secret >= 32 chars."
            )
        if "CHANGE_ME" in self.database_url or "change_me" in self.database_url:
            raise RuntimeError(
                "Unsafe placeholder password in DATABASE_URL for production."
            )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
