"""Render the SBERT embedding space of the stored documents as a 2D scatter (HTML/SVG).

There is no persistent vector DB: FAISS is rebuilt in-memory per /checks/run.
This script materialises the embeddings once so you can *see* the vector space:
documents are encoded with the same Sentence-BERT model, projected to 2D via PCA,
and each suspicious doc is linked to its nearest source by cosine similarity.

Run:  .venv/bin/python scripts/vector_viz.py
Open: vector-viz.html
"""
from __future__ import annotations

import html
import os
import sys
from pathlib import Path

import numpy as np
import psycopg
from sentence_transformers import SentenceTransformer

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ.setdefault("ENABLE_SBERT", "true")

DATABASE_URL = os.environ.get(
    "DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/postgres"
)
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
OUT = ROOT / "vector-viz.html"

WIDTH = 860
HEIGHT = 620
PAD = 56


def fetch_docs() -> list[dict]:
    conn = psycopg.connect(DATABASE_URL)
    cur = conn.cursor()
    cur.execute(
        "select id, kind, filename, extracted_text from plagiarism_documents "
        "where length(extracted_text) > 0 order by created_at asc"
    )
    rows = [
        {"id": r[0], "kind": r[1], "filename": r[2], "text": r[3]}
        for r in cur.fetchall()
    ]
    conn.close()
    return rows


def embed(docs: list[dict]) -> np.ndarray:
    model = SentenceTransformer(MODEL)
    vecs = model.encode([d["text"] for d in docs], normalize_embeddings=True)
    return np.asarray(vecs, dtype="float32")


def project_2d(vecs: np.ndarray) -> np.ndarray:
    from sklearn.decomposition import PCA

    return PCA(n_components=2).fit_transform(vecs)


def cosine(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b))


def esc(s: str) -> str:
    return html.escape(str(s))


def main() -> None:
    docs = fetch_docs()
    if not docs:
        raise SystemExit("No documents with text found in the database.")

    print(f"Encoding {len(docs)} documents with {MODEL} ...")
    vecs = embed(docs)
    xy = project_2d(vecs)

    xs, ys = xy[:, 0], xy[:, 1]
    def scale(v, vmin, vmax, a, b):
        span = (vmax - vmin) or 1.0
        return [a + (vi - vmin) / span * (b - a) for vi in v]
    sx = scale(xs, xs.min(), xs.max(), PAD, WIDTH - PAD)
    sy = scale(ys, ys.min(), ys.max(), HEIGHT - PAD, PAD)

    # nearest source for each suspicious doc
    source_idx = [i for i, d in enumerate(docs) if d["kind"] == "source"]
    links: list[tuple[int, int, float]] = []
    nearest: dict[int, tuple[int, float]] = {}
    for i, d in enumerate(docs):
        if d["kind"] != "suspicious" or not source_idx:
            continue
        best_j, best_s = max(((j, cosine(vecs[i], vecs[j])) for j in source_idx), key=lambda t: t[1])
        nearest[i] = (best_j, best_s)
        links.append((i, best_j, best_s))

    def color_for(kind: str) -> str:
        return "#10b981" if kind == "source" else "#f59e0b"

    # SVG
    parts = [f'<svg width="{WIDTH}" height="{HEIGHT}" viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label="Document embedding space">']
    parts.append('<rect width="100%" height="100%" fill="#0b0f15"/>')
    # faint grid
    for g in range(1, 5):
        gx = PAD + g * (WIDTH - 2 * PAD) / 5
        gy = PAD + g * (HEIGHT - 2 * PAD) / 5
        parts.append(f'<line x1="{gx:.0f}" y1="{PAD}" x2="{gx:.0f}" y2="{HEIGHT-PAD}" stroke="#1c2536" stroke-width="1"/>')
        parts.append(f'<line x1="{PAD}" y1="{gy:.0f}" x2="{WIDTH-PAD}" y2="{gy:.0f}" stroke="#1c2536" stroke-width="1"/>')

    # link lines (suspicious -> nearest source)
    for i, j, s in links:
        op = 0.12 + 0.5 * max(0.0, s)
        parts.append(
            f'<line x1="{sx[i]:.1f}" y1="{sy[i]:.1f}" x2="{sx[j]:.1f}" y2="{sy[j]:.1f}" '
            f'stroke="#06b6d4" stroke-width="1.4" stroke-opacity="{op:.2f}"/>'
        )

    # points
    for i, d in enumerate(docs):
        c = color_for(d["kind"])
        title = f"{d['kind']}: {d['filename']}"
        if i in nearest:
            j, s = nearest[i]
            title += f" | nearest source: {docs[j]['filename']} ({s:.2f})"
        parts.append(
            f'<circle cx="{sx[i]:.1f}" cy="{sy[i]:.1f}" r="7" fill="{c}" '
            f'stroke="#0b0f15" stroke-width="2"><title>{esc(title)}</title></circle>'
        )
        parts.append(
            f'<text x="{sx[i]+10:.1f}" y="{sy[i]+4:.1f}" font-size="10" fill="#9aa7ba">'
            f'{esc(d["filename"][:22])}</text>'
        )

    parts.append(
        f'<text x="{PAD}" y="30" font-size="16" font-weight="700" fill="#e6ecf5">'
        f'Document embedding space (SBERT → PCA 2D)</text>'
    )
    parts.append(
        f'<text x="{PAD}" y="48" font-size="11" fill="#6b7d96">'
        f'{len(docs)} docs · green=source, amber=suspicious · cyan line = nearest source by cosine</text>'
    )
    parts.append("</svg>")

    # nearest-source table
    rows_html = []
    for i, d in enumerate(docs):
        if d["kind"] != "suspicious" or i not in nearest:
            continue
        j, s = nearest[i]
        tone = "#ef4444" if s >= 0.7 else "#f59e0b" if s >= 0.4 else "#10b981"
        rows_html.append(
            f"<tr><td>{esc(d['filename'])}</td><td>{esc(docs[j]['filename'])}</td>"
            f"<td style='color:{tone};font-weight:700'>{s:.3f}</td></tr>"
        )
    table_html = (
        "<table style='border-collapse:collapse;width:100%;font-size:13px'>"
        "<tr style='color:#6b7d96;text-align:left'>"
        "<th style='padding:6px 10px;border-bottom:1px solid #1c2536'>Suspicious</th>"
        "<th style='padding:6px 10px;border-bottom:1px solid #1c2536'>Nearest source</th>"
        "<th style='padding:6px 10px;border-bottom:1px solid #1c2536'>Cosine</th></tr>"
        + "".join(rows_html)
        + "</table>"
        if rows_html
        else "<p style='color:#6b7d96'>No suspicious documents to compare.</p>"
    )

    doc = (
        "<!doctype html><html><head><meta charset='utf-8'>"
        "<title>Vector space — Plagiarism Lab</title>"
        "<style>body{background:#090c10;color:#e6ecf5;font-family:DM Sans,system-ui,sans-serif;"
        "margin:0;padding:32px} h1{font-family:'Space Grotesk',sans-serif}"
        ".wrap{max-width:900px;margin:0 auto}</style></head>"
        "<body><div class='wrap'>"
        + "".join(parts)
        + f"<h1 style='margin-top:28px;font-size:18px'>Nearest source per suspicious doc</h1>"
        + table_html
        + "<p style='color:#3a4c65;font-size:12px;margin-top:24px'>FAISS indeksi hər check-də yaddaşda yenidən tikilir; "
        "bu səhifə embedding-ləri bir dəfə materiallaşdırıb göstərir. "
        "scripts/vector_viz.py ilə yenidən işlə.</p>"
        + "</div></body></html>"
    )
    OUT.write_text(doc, encoding="utf-8")
    print(f"Wrote {OUT}  ({len(docs)} docs, {len(links)} links)")


if __name__ == "__main__":
    main()
