from __future__ import annotations

from uuid import uuid4

from supabase import Client, create_client

from .config import Settings
from .extraction import file_extension


def supabase_client(settings: Settings) -> Client:
    return create_client(str(settings.supabase_url), settings.supabase_service_role_key)


def safe_storage_name(filename: str) -> str:
    cleaned = "".join(char if char.isalnum() or char in "._-" else "_" for char in filename)
    return cleaned or "document.txt"


def upload_document_file(settings: Settings, kind: str, filename: str, data: bytes, content_type: str | None) -> str:
    client = supabase_client(settings)
    storage_path = f"documents/{kind}/{uuid4()}{file_extension(filename)}"
    client.storage.from_(settings.supabase_storage_bucket).upload(
        storage_path,
        data,
        {"content-type": content_type or "application/octet-stream", "upsert": "false"},
    )
    return storage_path


def upload_report_file(settings: Settings, check_id: str, data: bytes) -> tuple[str, str]:
    client = supabase_client(settings)
    storage_path = f"reports/{check_id}/plagiarism-report-{check_id}.pdf"
    bucket = client.storage.from_(settings.supabase_storage_bucket)
    bucket.upload(storage_path, data, {"content-type": "application/pdf", "upsert": "true"})
    signed = bucket.create_signed_url(storage_path, settings.report_signed_url_expires)
    signed_url = signed.get("signedURL") or signed.get("signed_url") or ""
    return storage_path, signed_url


def delete_storage_object(settings: Settings, storage_path: str) -> None:
    client = supabase_client(settings)
    client.storage.from_(settings.supabase_storage_bucket).remove([storage_path])
