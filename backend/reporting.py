from __future__ import annotations

from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def build_report_pdf(result: dict) -> bytes:
    buffer = BytesIO()
    styles = getSampleStyleSheet()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title="Plagiarism Report")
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
    elements.extend([table, Spacer(1, 18), Paragraph("Matched passages", styles["Heading2"])])

    for match in result["matches"]:
        elements.append(Paragraph(match["source_filename"], styles["Heading3"]))
        for passage in match["passages"][:4]:
            elements.append(Paragraph(f"Suspicious: {passage['suspicious']}", styles["BodyText"]))
            elements.append(Paragraph(f"Source: {passage['source']}", styles["BodyText"]))
            elements.append(Spacer(1, 8))

    doc.build(elements)
    return buffer.getvalue()
