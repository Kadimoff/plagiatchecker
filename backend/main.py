from __future__ import annotations

import os
import sys
import time
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from python_service.plagiarism import combine_scores, get_top_k_matches, highlight_matches, score_documents  # noqa: E402

from . import db
from .config import Settings, get_settings
from .extraction import extract_text_from_bytes, sanitize_text, validate_file
from .reporting import build_report_pdf
from .security import CurrentUser, get_current_user, require_admin
from .storage import delete_storage_object, report_file_path, save_report_file, upload_document_file

DetectionMode = Literal["classical", "semantic", "hybrid"]

app = FastAPI(title="Text Plagiarism Detection API", version="1.0.0")

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Admin-Key"],
)


class RunCheckRequest(BaseModel):
    suspicious_id: UUID = Field(alias="suspiciousId")
    mode: DetectionMode = "classical"
    top_k: int = Field(default=10, alias="topK", ge=1, le=25)


class ReportRequest(BaseModel):
    check_id: UUID = Field(alias="checkId")


def preview(text: str, limit: int = 420) -> str:
    return text[:limit]


def document_response(row: dict) -> dict:
    return {
        "id": str(row["id"]),
        "filename": row["filename"],
        "size": row["size_bytes"],
        "text_preview": row["text_preview"],
        "created_at": row["created_at"].isoformat(),
    }


def result_response(settings: Settings, check_id: UUID, user: CurrentUser) -> dict:
    check = db.one(
        settings,
        """
        select * from plagiarism_checks
        where id = %s and (user_id = %s or %s)
        """,
        (check_id, user.user_id, user.is_admin),
    )
    if not check:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Result was not found.")

    matches = db.many(
        settings,
        """
        select * from plagiarism_matches
        where check_id = %s
        order by final_score desc
        """,
        (check_id,),
    )
    return {
        "id": str(check["id"]),
        "suspicious_id": str(check["suspicious_document_id"]),
        "suspicious_filename": check["suspicious_filename"],
        "mode": check["mode"],
        "overall_score": float(check["overall_score"]),
        "runtime_ms": check["runtime_ms"],
        "method": check["method"],
        "created_at": check["created_at"].isoformat(),
        "suspicious_preview": check["suspicious_preview"],
        "matches": [
            {
                "source_id": str(match["source_document_id"]),
                "source_filename": match["source_filename"],
                "tfidf_score": float(match["tfidf_score"]),
                "semantic_score": float(match["semantic_score"]),
                "final_score": float(match["final_score"]),
                "passages": match["passages"],
            }
            for match in matches
        ],
    }


def method_label(mode: str, semantic_available: bool) -> str:
    if mode == "semantic":
        return "Semantic similarity (Sentence-BERT + FAISS)" if semantic_available else "Semantic similarity fallback"
    if mode == "hybrid":
        suffix = "SBERT/FAISS" if semantic_available else "semantic fallback"
        return f"Hybrid: 0.6 * TF-IDF + 0.4 * {suffix}"
    return "Classical: TF-IDF, word 4-grams, character 5-8 grams, cosine similarity"


@app.get("/health")
def health(settings: Annotated[Settings, Depends(get_settings)]) -> dict:
    db.one(settings, "select 1 as ready")
    return {"ok": True, "service": "plagiarism-api", "database": "ready"}


@app.post("/documents/suspicious")
async def upload_suspicious_document(
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
    file: UploadFile | None = File(default=None),
    text: str = Form(default=""),
) -> dict:
    if file and file.filename:
        data = await file.read()
        try:
            validate_file(file.filename, file.content_type, len(data), settings)
            extracted_text = extract_text_from_bytes(file.filename, data, settings)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
        filename = file.filename
        content_type = file.content_type
    else:
        extracted_text = sanitize_text(text, settings)
        data = extracted_text.encode("utf-8")
        filename = "pasted-text.txt"
        content_type = "text/plain"

    if len(extracted_text.strip()) < 20:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Extracted text is too short for analysis.")

    storage_path = upload_document_file(settings, "suspicious", filename, data, content_type)
    row = db.execute(
        settings,
        """
        insert into plagiarism_documents
          (user_id, kind, filename, content_type, size_bytes, storage_path, text_preview, extracted_text)
        values (%s, 'suspicious', %s, %s, %s, %s, %s, %s)
        returning *
        """,
        (user.user_id, filename, content_type, len(data), storage_path, preview(extracted_text), extracted_text),
    )
    return document_response(row)


@app.get("/documents/source")
def list_source_documents(
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    rows = db.many(
        settings,
        """
        select id, filename, size_bytes, text_preview, created_at
        from plagiarism_documents
        where kind = 'source'
        order by created_at desc
        """,
    )
    return {"documents": [document_response(row) for row in rows]}


@app.post("/documents/source")
async def upload_source_document(
    settings: Annotated[Settings, Depends(get_settings)],
    admin: Annotated[CurrentUser, Depends(require_admin)],
    file: UploadFile = File(...),
) -> dict:
    filename = file.filename or "document.txt"
    data = await file.read()
    try:
        validate_file(filename, file.content_type, len(data), settings)
        extracted_text = extract_text_from_bytes(filename, data, settings)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if len(extracted_text.strip()) < 20:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Extracted text is too short.")

    storage_path = upload_document_file(settings, "source", filename, data, file.content_type)
    row = db.execute(
        settings,
        """
        insert into plagiarism_documents
          (user_id, kind, filename, content_type, size_bytes, storage_path, text_preview, extracted_text)
        values (%s, 'source', %s, %s, %s, %s, %s, %s)
        returning *
        """,
        (admin.user_id, filename, file.content_type, len(data), storage_path, preview(extracted_text), extracted_text),
    )
    return document_response(row)


@app.delete("/documents/source/{document_id}")
def delete_source_document(
    document_id: UUID,
    settings: Annotated[Settings, Depends(get_settings)],
    admin: Annotated[CurrentUser, Depends(require_admin)],
) -> dict:
    row = db.one(settings, "select storage_path from plagiarism_documents where id = %s and kind = 'source'", (document_id,))
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source document was not found.")
    db.execute(settings, "delete from plagiarism_documents where id = %s and kind = 'source'", (document_id,))
    delete_storage_object(settings, row["storage_path"])
    return {"deleted": True}


@app.post("/checks/run")
def run_check(
    payload: RunCheckRequest,
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    suspicious = db.one(
        settings,
        """
        select * from plagiarism_documents
        where id = %s and kind = 'suspicious' and (user_id = %s or %s)
        """,
        (payload.suspicious_id, user.user_id, user.is_admin),
    )
    if not suspicious:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suspicious document was not found.")

    sources = db.many(
        settings,
        "select * from plagiarism_documents where kind = 'source' order by created_at desc",
    )
    if not sources:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Upload source documents before checking.")

    start = time.perf_counter()
    source_texts = [row["extracted_text"] for row in sources]
    breakdown = score_documents(suspicious["extracted_text"], source_texts, payload.mode)
    final_scores = [
        combine_scores(tfidf, semantic, payload.mode)
        for tfidf, semantic in zip(breakdown.tfidf_scores, breakdown.semantic_scores)
    ]
    top_matches = get_top_k_matches(final_scores, payload.top_k)
    runtime_ms = int((time.perf_counter() - start) * 1000)
    overall_score = max(final_scores) if final_scores else 0.0

    check = db.execute(
        settings,
        """
        insert into plagiarism_checks
          (user_id, suspicious_document_id, suspicious_filename, mode, overall_score, runtime_ms, method, suspicious_preview)
        values (%s, %s, %s, %s, %s, %s, %s, %s)
        returning *
        """,
        (
            user.user_id,
            payload.suspicious_id,
            suspicious["filename"],
            payload.mode,
            overall_score,
            runtime_ms,
            method_label(payload.mode, breakdown.semantic_available),
            preview(suspicious["extracted_text"], 900),
        ),
    )

    for source_index, final_score in top_matches:
        source = sources[source_index]
        passages = highlight_matches(suspicious["extracted_text"], source["extracted_text"])
        db.execute(
            settings,
            """
            insert into plagiarism_matches
              (check_id, source_document_id, source_filename, tfidf_score, semantic_score, final_score, passages)
            values (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                check["id"],
                source["id"],
                source["filename"],
                breakdown.tfidf_scores[source_index],
                breakdown.semantic_scores[source_index],
                final_score,
                db.to_json(passages),
            ),
        )

    return result_response(settings, check["id"], user)


@app.get("/checks/results/{check_id}")
def get_result(
    check_id: UUID,
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    return result_response(settings, check_id, user)


@app.get("/dashboard")
def dashboard(
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    stats = db.one(
        settings,
        """
        select
          (select count(*) from plagiarism_checks where user_id = %s or %s) as total_checked,
          (select count(*) from plagiarism_documents where kind = 'source') as source_documents,
          coalesce((select avg(overall_score) from plagiarism_checks where user_id = %s or %s), 0) as average_similarity
        """,
        (user.user_id, user.is_admin, user.user_id, user.is_admin),
    )
    recent = db.many(
        settings,
        """
        select id from plagiarism_checks
        where user_id = %s or %s
        order by created_at desc
        limit 5
        """,
        (user.user_id, user.is_admin),
    )
    return {
        "total_checked": stats["total_checked"],
        "source_documents": stats["source_documents"],
        "average_similarity": float(stats["average_similarity"]),
        "recent_checks": [result_response(settings, row["id"], user) for row in recent],
    }


@app.get("/evaluation")
def evaluation(
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    latest = db.one(
        settings,
        """
        select extracted_text from plagiarism_documents
        where kind = 'suspicious' and (user_id = %s or %s)
        order by created_at desc
        limit 1
        """,
        (user.user_id, user.is_admin),
    )
    sources = db.many(settings, "select extracted_text from plagiarism_documents where kind = 'source' order by created_at desc")
    if not latest or not sources:
        return {
            "precision_at_k": 0,
            "recall_at_k": 0,
            "runtime_ms": 0,
            "documents_processed": 0,
            "word_ngram_score": 0,
            "char_ngram_score": 0,
            "semantic_available": False,
        }
    start = time.perf_counter()
    breakdown = score_documents(latest["extracted_text"], [row["extracted_text"] for row in sources], "classical")
    top = get_top_k_matches(breakdown.tfidf_scores, 10)
    relevant = [score for _, score in top if score >= 0.3]
    all_relevant = [score for score in breakdown.tfidf_scores if score >= 0.3]
    return {
        "precision_at_k": len(relevant) / max(1, min(10, len(sources))),
        "recall_at_k": len(relevant) / max(1, len(all_relevant)),
        "runtime_ms": int((time.perf_counter() - start) * 1000),
        "documents_processed": len(sources),
        "word_ngram_score": max(breakdown.tfidf_scores) if breakdown.tfidf_scores else 0,
        "char_ngram_score": max(breakdown.tfidf_scores) if breakdown.tfidf_scores else 0,
        "semantic_available": breakdown.semantic_available,
    }


@app.post("/reports/generate")
def generate_report(
    payload: ReportRequest,
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> dict:
    result = result_response(settings, payload.check_id, user)
    pdf = build_report_pdf(result)
    storage_path = save_report_file(settings, str(payload.check_id), pdf)
    url = f"{request.base_url}reports/file/{payload.check_id}"
    row = db.execute(
        settings,
        """
        insert into plagiarism_reports (check_id, storage_path, signed_url)
        values (%s, %s, %s)
        returning *
        """,
        (payload.check_id, storage_path, url),
    )
    return {
        "id": str(row["id"]),
        "check_id": str(payload.check_id),
        "filename": f"plagiarism-report-{payload.check_id}.pdf",
        "url": url,
    }


@app.get("/reports/file/{check_id}")
def serve_report_file(
    check_id: UUID,
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[CurrentUser, Depends(get_current_user)],
) -> FileResponse:
    full = report_file_path(settings, str(check_id))
    if not full.exists():
        result = result_response(settings, check_id, user)
        pdf = build_report_pdf(result)
        save_report_file(settings, str(check_id), pdf)
    return FileResponse(
        full,
        media_type="application/pdf",
        filename=f"plagiarism-report-{check_id}.pdf",
    )
