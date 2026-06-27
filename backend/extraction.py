from io import BytesIO
import re

from docx import Document
from pypdf import PdfReader

from .config import Settings

ACCEPTED_EXTENSIONS = {".txt", ".pdf", ".docx"}
ACCEPTED_CONTENT_TYPES = {
    "text/plain",
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
}


def file_extension(filename: str) -> str:
    index = filename.rfind(".")
    return "" if index == -1 else filename[index:].lower()


def validate_file(filename: str, content_type: str | None, size: int, settings: Settings) -> None:
    extension = file_extension(filename)
    if extension not in ACCEPTED_EXTENSIONS:
        raise ValueError("Unsupported file type. Upload TXT, PDF, or DOCX files only.")
    if content_type and content_type not in ACCEPTED_CONTENT_TYPES:
        raise ValueError("Unsupported content type.")
    if size <= 0:
        raise ValueError("The uploaded file is empty.")
    if size > settings.max_upload_bytes:
        raise ValueError(f"File is too large. Maximum upload size is {settings.max_upload_bytes // (1024 * 1024)} MB.")


def sanitize_text(text: str, settings: Settings) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"\s+", " ", text)
    return text.strip()[: settings.max_extracted_chars]


def extract_text_from_bytes(filename: str, data: bytes, settings: Settings) -> str:
    extension = file_extension(filename)
    if extension == ".txt":
        return sanitize_text(data.decode("utf-8", errors="ignore"), settings)
    if extension == ".pdf":
        reader = PdfReader(BytesIO(data))
        pages = reader.pages[: settings.max_pdf_pages]
        return sanitize_text("\n".join(page.extract_text() or "" for page in pages), settings)
    if extension == ".docx":
        document = Document(BytesIO(data))
        return sanitize_text("\n".join(paragraph.text for paragraph in document.paragraphs), settings)
    raise ValueError("Unsupported file type.")
