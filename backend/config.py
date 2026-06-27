from functools import lru_cache
from typing import List

from pydantic import AnyHttpUrl, Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Text Plagiarism Detection API"
    environment: str = "production"
    frontend_origin: str = Field(default="http://localhost:3000", validation_alias="FRONTEND_ORIGIN")

    database_url: str = Field(validation_alias="DATABASE_URL")
    supabase_url: AnyHttpUrl = Field(validation_alias="SUPABASE_URL")
    supabase_service_role_key: str = Field(validation_alias="SUPABASE_SERVICE_ROLE_KEY")
    supabase_storage_bucket: str = Field(default="plagiarism", validation_alias="SUPABASE_STORAGE_BUCKET")
    supabase_jwt_secret: str | None = Field(default=None, validation_alias="SUPABASE_JWT_SECRET")

    auth_required: bool = Field(default=True, validation_alias="AUTH_REQUIRED")
    admin_emails: str = Field(default="", validation_alias="ADMIN_EMAILS")
    admin_api_key: str | None = Field(default=None, validation_alias="ADMIN_API_KEY")

    max_upload_bytes: int = Field(default=12 * 1024 * 1024, validation_alias="MAX_UPLOAD_BYTES")
    max_extracted_chars: int = Field(default=250_000, validation_alias="MAX_EXTRACTED_CHARS")
    max_pdf_pages: int = Field(default=120, validation_alias="MAX_PDF_PAGES")
    report_signed_url_expires: int = Field(default=60 * 60 * 24 * 7, validation_alias="REPORT_SIGNED_URL_EXPIRES")
    enable_sbert: bool = Field(default=False, validation_alias="ENABLE_SBERT")

    @property
    def cors_origins(self) -> List[str]:
        values = [origin.strip() for origin in self.frontend_origin.split(",") if origin.strip()]
        return values or ["http://localhost:3000"]

    @property
    def admin_email_set(self) -> set[str]:
        return {email.strip().lower() for email in self.admin_emails.split(",") if email.strip()}


@lru_cache
def get_settings() -> Settings:
    return Settings()
