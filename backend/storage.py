from __future__ import annotations

import shutil
from pathlib import Path
from uuid import uuid4

from .config import Settings
from .extraction import file_extension


def _root(settings: Settings) -> Path:
    """Resolved storage root directory (defaults to the project root)."""
    return Path(settings.storage_dir or ".").resolve()


def _safe_join(root: Path, rel: str) -> Path:
    """Join a relative storage path under root, refusing path traversal."""
    full = (root / rel).resolve()
    try:
        full.relative_to(root)
    except ValueError as exc:
        raise ValueError(f"Refusing storage path outside root: {rel}") from exc
    return full


def upload_document_file(
    settings: Settings, kind: str, filename: str, data: bytes, content_type: str | None
) -> str:
    """Persist an uploaded document blob locally; return the relative storage path."""
    root = _root(settings)
    rel = f"uploads/{kind}/{uuid4()}{file_extension(filename)}"
    full = _safe_join(root, rel)
    full.parent.mkdir(parents=True, exist_ok=True)
    full.write_bytes(data)
    return rel


def save_report_file(settings: Settings, check_id: str, data: bytes) -> str:
    """Persist a generated PDF report locally; return the relative storage path."""
    root = _root(settings)
    rel = f"reports/{check_id}/plagiarism-report-{check_id}.pdf"
    full = _safe_join(root, rel)
    full.parent.mkdir(parents=True, exist_ok=True)
    full.write_bytes(data)
    return rel


def report_file_path(settings: Settings, check_id: str) -> Path:
    """Absolute path to a stored report PDF (may not exist)."""
    return _safe_join(_root(settings), f"reports/{check_id}/plagiarism-report-{check_id}.pdf")


def delete_storage_object(settings: Settings, storage_path: str) -> None:
    """Remove a locally stored object; silently ignore missing files."""
    if not storage_path:
        return
    full = _safe_join(_root(settings), storage_path)
    try:
        full.unlink(missing_ok=True)
    except IsADirectoryError:
        # A legacy path may point at a directory; clear it best-effort.
        shutil.rmtree(full, ignore_errors=True)
