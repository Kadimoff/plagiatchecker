from __future__ import annotations

import argparse
import json
import os
import re
import sqlite3
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

from plagiarism import (
    clean_text,
    combine_scores,
    compute_tfidf_similarity,
    compute_word_char_scores,
    get_top_k_matches,
    highlight_matches,
    score_documents,
)

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "python_service" / "storage" / "plagiarism.db"
REPORT_DIR = ROOT / "reports"
MAX_EXTRACTED_CHARS = int(os.getenv("MAX_EXTRACTED_CHARS", "250000"))
MAX_PDF_PAGES = int(os.getenv("MAX_PDF_PAGES", "120"))


def respond(payload: Any) -> None:
    print(json.dumps(payload, ensure_ascii=False))


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS source_documents (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              filename TEXT NOT NULL,
              stored_path TEXT NOT NULL,
              size INTEGER NOT NULL,
              text TEXT NOT NULL,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS suspicious_documents (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              filename TEXT NOT NULL,
              stored_path TEXT NOT NULL,
              size INTEGER NOT NULL,
              text TEXT NOT NULL,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS checks (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              suspicious_id INTEGER NOT NULL,
              suspicious_filename TEXT NOT NULL,
              mode TEXT NOT NULL,
              overall_score REAL NOT NULL,
              runtime_ms INTEGER NOT NULL,
              method TEXT NOT NULL,
              suspicious_preview TEXT NOT NULL,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS matches (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              check_id INTEGER NOT NULL,
              source_id INTEGER NOT NULL,
              source_filename TEXT NOT NULL,
              tfidf_score REAL NOT NULL,
              semantic_score REAL NOT NULL,
              final_score REAL NOT NULL,
              passages_json TEXT NOT NULL
            );
            """
        )


def sanitize_text(text: str) -> str:
    text = text.replace("\x00", " ")
    text = re.sub(r"\s+", " ", text)
    return text.strip()[:MAX_EXTRACTED_CHARS]


def extract_text(path: str) -> str:
    file_path = Path(path)
    suffix = file_path.suffix.lower()

    if suffix == ".txt":
        return sanitize_text(file_path.read_text(encoding="utf-8", errors="ignore"))

    if suffix == ".pdf":
        try:
            from pypdf import PdfReader

            reader = PdfReader(str(file_path))
            pages = reader.pages[:MAX_PDF_PAGES]
            return sanitize_text("\n".join(page.extract_text() or "" for page in pages))
        except Exception as exc:
            raise RuntimeError(f"Could not extract text from PDF: {exc}") from exc

    if suffix == ".docx":
        try:
            from docx import Document

            document = Document(str(file_path))
            return sanitize_text("\n".join(paragraph.text for paragraph in document.paragraphs))
        except Exception as exc:
            raise RuntimeError(f"Could not extract text from DOCX: {exc}") from exc

    raise ValueError("Unsupported file type.")


def preview(text: str, limit: int = 420) -> str:
    return sanitize_text(text)[:limit]


def upload_document(kind: str, path: str, original_name: str) -> dict:
    init_db()
    text = extract_text(path)
    if len(clean_text(text)) < 10:
        raise ValueError("Extracted text is empty or too short for analysis.")

    table = "source_documents" if kind == "source" else "suspicious_documents"
    created_at = datetime.utcnow().isoformat(timespec="seconds") + "Z"
    size = os.path.getsize(path)

    with connect() as conn:
        cursor = conn.execute(
            f"INSERT INTO {table} (filename, stored_path, size, text, created_at) VALUES (?, ?, ?, ?, ?)",
            (original_name, str(Path(path)), size, text, created_at),
        )
        document_id = cursor.lastrowid

    return {
        "id": document_id,
        "filename": original_name,
        "size": size,
        "text_preview": preview(text),
        "created_at": created_at,
    }


def list_sources() -> dict:
    init_db()
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, filename, size, substr(text, 1, 420) AS text_preview, created_at "
            "FROM source_documents ORDER BY created_at DESC"
        ).fetchall()
    return {"documents": [dict(row) for row in rows]}


def delete_source(document_id: int) -> dict:
    init_db()
    with connect() as conn:
        row = conn.execute("SELECT stored_path FROM source_documents WHERE id = ?", (document_id,)).fetchone()
        if not row:
            return {"deleted": False}
        conn.execute("DELETE FROM source_documents WHERE id = ?", (document_id,))
    return {"deleted": True}


def method_label(mode: str, semantic_available: bool) -> str:
    if mode == "semantic":
        suffix = "Sentence-BERT + FAISS" if semantic_available else "hashed embedding fallback"
        return f"Semantic similarity ({suffix})"
    if mode == "hybrid":
        suffix = "SBERT/FAISS" if semantic_available else "semantic fallback"
        return f"Hybrid: 0.6 * TF-IDF + 0.4 * {suffix}"
    return "Classical: TF-IDF, word 4-grams, character 5-8 grams, cosine similarity"


def run_check(suspicious_id: int, mode: str, top_k: int) -> dict:
    init_db()
    if mode not in {"classical", "semantic", "hybrid"}:
        raise ValueError("Invalid detection mode.")

    with connect() as conn:
        suspicious = conn.execute(
            "SELECT * FROM suspicious_documents WHERE id = ?", (suspicious_id,)
        ).fetchone()
        sources = conn.execute("SELECT * FROM source_documents ORDER BY created_at DESC").fetchall()

    if not suspicious:
        raise ValueError("Suspicious document was not found.")
    if not sources:
        raise ValueError("Upload at least one source document before running a check.")

    start = time.perf_counter()
    source_texts = [row["text"] for row in sources]
    breakdown = score_documents(suspicious["text"], source_texts, mode)
    final_scores = [
        combine_scores(tfidf, semantic, mode)
        for tfidf, semantic in zip(breakdown.tfidf_scores, breakdown.semantic_scores)
    ]
    top_matches = get_top_k_matches(final_scores, top_k)
    runtime_ms = int((time.perf_counter() - start) * 1000)
    overall_score = max(final_scores) if final_scores else 0.0
    created_at = datetime.utcnow().isoformat(timespec="seconds") + "Z"

    with connect() as conn:
        cursor = conn.execute(
            """
            INSERT INTO checks
              (suspicious_id, suspicious_filename, mode, overall_score, runtime_ms, method, suspicious_preview, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                suspicious_id,
                suspicious["filename"],
                mode,
                overall_score,
                runtime_ms,
                method_label(mode, breakdown.semantic_available),
                preview(suspicious["text"], 900),
                created_at,
            ),
        )
        check_id = cursor.lastrowid
        for source_index, final_score in top_matches:
            source = sources[source_index]
            passages = highlight_matches(suspicious["text"], source["text"])
            conn.execute(
                """
                INSERT INTO matches
                  (check_id, source_id, source_filename, tfidf_score, semantic_score, final_score, passages_json)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    check_id,
                    source["id"],
                    source["filename"],
                    breakdown.tfidf_scores[source_index],
                    breakdown.semantic_scores[source_index],
                    final_score,
                    json.dumps(passages, ensure_ascii=False),
                ),
            )

    return get_result(check_id)


def get_result(check_id: int) -> dict:
    init_db()
    with connect() as conn:
        check = conn.execute("SELECT * FROM checks WHERE id = ?", (check_id,)).fetchone()
        if not check:
            raise ValueError("Result was not found.")
        matches = conn.execute(
            "SELECT * FROM matches WHERE check_id = ? ORDER BY final_score DESC", (check_id,)
        ).fetchall()

    payload = dict(check)
    payload["matches"] = [
        {
            "source_id": row["source_id"],
            "source_filename": row["source_filename"],
            "tfidf_score": row["tfidf_score"],
            "semantic_score": row["semantic_score"],
            "final_score": row["final_score"],
            "passages": json.loads(row["passages_json"]),
        }
        for row in matches
    ]
    return payload


def dashboard() -> dict:
    init_db()
    with connect() as conn:
        checked = conn.execute("SELECT COUNT(*) AS count FROM checks").fetchone()["count"]
        source_count = conn.execute("SELECT COUNT(*) AS count FROM source_documents").fetchone()["count"]
        average = conn.execute("SELECT AVG(overall_score) AS avg_score FROM checks").fetchone()["avg_score"] or 0.0
        recent_rows = conn.execute("SELECT id FROM checks ORDER BY created_at DESC LIMIT 5").fetchall()
    return {
        "total_checked": checked,
        "source_documents": source_count,
        "average_similarity": average,
        "recent_checks": [get_result(row["id"]) for row in recent_rows],
    }


def evaluation(top_k: int) -> dict:
    init_db()
    start = time.perf_counter()
    with connect() as conn:
        suspicious = conn.execute("SELECT text FROM suspicious_documents ORDER BY created_at DESC LIMIT 1").fetchone()
        sources = conn.execute("SELECT text FROM source_documents ORDER BY created_at DESC").fetchall()

    if not suspicious or not sources:
        return {
            "precision_at_k": 0,
            "recall_at_k": 0,
            "runtime_ms": 0,
            "documents_processed": 0,
            "word_ngram_score": 0,
            "char_ngram_score": 0,
            "semantic_available": False,
        }

    source_texts = [row["text"] for row in sources]
    tfidf_scores = compute_tfidf_similarity(suspicious["text"], source_texts)
    word_scores, char_scores = compute_word_char_scores(suspicious["text"], source_texts)
    top = get_top_k_matches(tfidf_scores, top_k)
    relevant = [score for _, score in top if score >= 0.3]
    runtime_ms = int((time.perf_counter() - start) * 1000)
    return {
        "precision_at_k": len(relevant) / max(1, min(top_k, len(source_texts))),
        "recall_at_k": len(relevant) / max(1, len([score for score in tfidf_scores if score >= 0.3])),
        "runtime_ms": runtime_ms,
        "documents_processed": len(source_texts),
        "word_ngram_score": max(word_scores) if word_scores else 0,
        "char_ngram_score": max(char_scores) if char_scores else 0,
        "semantic_available": False,
    }


def generate_report(check_id: int) -> dict:
    result = get_result(check_id)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    output_path = REPORT_DIR / f"plagiarism-report-{check_id}.pdf"

    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

        styles = getSampleStyleSheet()
        doc = SimpleDocTemplate(str(output_path), pagesize=A4, title="Plagiarism Report")
        elements = [
            Paragraph("Text Plagiarism Detection Report", styles["Title"]),
            Spacer(1, 14),
            Paragraph(f"Uploaded document: {result['suspicious_filename']}", styles["Normal"]),
            Paragraph(f"Date/time of analysis: {result['created_at']}", styles["Normal"]),
            Paragraph(f"Overall similarity: {result['overall_score'] * 100:.1f}%", styles["Normal"]),
            Paragraph(f"Method used: {result['method']}", styles["Normal"]),
            Spacer(1, 14),
        ]
        rows = [["Source document", "TF-IDF", "Semantic", "Final"]]
        for match in result["matches"]:
            rows.append([
                match["source_filename"],
                f"{match['tfidf_score'] * 100:.1f}%",
                f"{match['semantic_score'] * 100:.1f}%",
                f"{match['final_score'] * 100:.1f}%",
            ])
        table = Table(rows, hAlign="LEFT")
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#41695b")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#607482")),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("PADDING", (0, 0), (-1, -1), 7),
        ]))
        elements.append(table)
        elements.append(Spacer(1, 18))
        elements.append(Paragraph("Matched passages", styles["Heading2"]))
        for match in result["matches"]:
            elements.append(Paragraph(match["source_filename"], styles["Heading3"]))
            for passage in match["passages"][:4]:
                elements.append(Paragraph(f"Suspicious: {passage['suspicious']}", styles["BodyText"]))
                elements.append(Paragraph(f"Source: {passage['source']}", styles["BodyText"]))
                elements.append(Spacer(1, 8))
        doc.build(elements)
    except Exception:
        output_path.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")

    return {"path": str(output_path), "filename": output_path.name}


def main() -> None:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("init-db")

    upload = sub.add_parser("upload")
    upload.add_argument("--kind", choices=["source", "suspicious"], required=True)
    upload.add_argument("--path", required=True)
    upload.add_argument("--original-name", required=True)

    sub.add_parser("list-sources")

    delete = sub.add_parser("delete-source")
    delete.add_argument("--id", type=int, required=True)

    run = sub.add_parser("run-check")
    run.add_argument("--document-id", type=int, required=True)
    run.add_argument("--mode", choices=["classical", "semantic", "hybrid"], default="classical")
    run.add_argument("--top-k", type=int, default=10)

    result = sub.add_parser("result")
    result.add_argument("--id", type=int, required=True)

    report = sub.add_parser("report")
    report.add_argument("--check-id", type=int, required=True)

    eval_parser = sub.add_parser("evaluation")
    eval_parser.add_argument("--top-k", type=int, default=10)

    sub.add_parser("dashboard")

    args = parser.parse_args()

    try:
        if args.command == "init-db":
            init_db()
            respond({"ok": True})
        elif args.command == "upload":
            respond(upload_document(args.kind, args.path, args.original_name))
        elif args.command == "list-sources":
            respond(list_sources())
        elif args.command == "delete-source":
            respond(delete_source(args.id))
        elif args.command == "run-check":
            respond(run_check(args.document_id, args.mode, args.top_k))
        elif args.command == "result":
            respond(get_result(args.id))
        elif args.command == "dashboard":
            respond(dashboard())
        elif args.command == "report":
            respond(generate_report(args.check_id))
        elif args.command == "evaluation":
            respond(evaluation(args.top_k))
    except Exception as exc:
        respond({"error": str(exc)})
        sys.exit(1)


if __name__ == "__main__":
    main()
