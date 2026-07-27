from __future__ import annotations

from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

# Register a Unicode-capable TrueType font so non-Latin text (Azerbaijani
# ə/ı/ğ/ş, Cyrillic, etc.) renders instead of raising encoding errors.
_FONTS_DIR = Path(__file__).resolve().parent / "fonts"
_FONT_REGISTERED = False


def _ensure_fonts() -> None:
    global _FONT_REGISTERED
    if _FONT_REGISTERED:
        return
    regular = _FONTS_DIR / "DejaVuSans.ttf"
    bold = _FONTS_DIR / "DejaVuSans-Bold.ttf"
    if regular.exists():
        pdfmetrics.registerFont(TTFont("DejaVu", str(regular)))
        pdfmetrics.registerFont(TTFont("DejaVu-Bold", str(bold) if bold.exists() else str(regular)))
        try:
            from reportlab.pdfbase.pdfmetrics import registerFontFamily

            registerFontFamily("DejaVu", normal="DejaVu", bold="DejaVu-Bold")
        except Exception:
            pass
    _FONT_REGISTERED = True


def _font() -> str:
    return "DejaVu" if (_FONTS_DIR / "DejaVuSans.ttf").exists() else "Helvetica"


def _font_bold() -> str:
    return "DejaVu-Bold" if (_FONTS_DIR / "DejaVuSans.ttf").exists() else "Helvetica-Bold"


def _styles():
    _ensure_fonts()
    base = getSampleStyleSheet()
    font = _font()
    font_b = _font_bold()
    base["Title"].fontName = font_b
    base["Heading2"].fontName = font_b
    base["Heading3"].fontName = font_b
    for key in ("Normal", "BodyText"):
        base[key].fontName = font
    base["BodyText"].fontSize = 9
    base["BodyText"].leading = 12
    return base


def build_report_pdf(result: dict) -> bytes:
    styles = _styles()
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title="Plagiarism Report")
    elements = [
        Paragraph("Text Plagiarism Detection Report", styles["Title"]),
        Spacer(1, 14),
        Paragraph(f"Uploaded document: {escape(str(result['suspicious_filename']))}", styles["Normal"]),
        Paragraph(f"Date/time of analysis: {escape(str(result['created_at']))}", styles["Normal"]),
        Paragraph(f"Overall similarity: {result['overall_score'] * 100:.1f}%", styles["Normal"]),
        Paragraph(f"Method used: {escape(str(result['method']))}", styles["Normal"]),
        Spacer(1, 14),
    ]

    rows = [["Source document", "TF-IDF", "Semantic", "Final"]]
    for match in result["matches"]:
        rows.append([
            escape(str(match["source_filename"])),
            f"{match['tfidf_score'] * 100:.1f}%",
            f"{match['semantic_score'] * 100:.1f}%",
            f"{match['final_score'] * 100:.1f}%",
        ])

    table = Table(rows, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#10b981")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#2a3a52")),
        ("FONTNAME", (0, 0), (-1, 0), _font_bold()),
        ("FONTNAME", (0, 1), (-1, -1), _font()),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("PADDING", (0, 0), (-1, -1), 7),
    ]))
    elements.extend([table, Spacer(1, 18), Paragraph("Matched passages", styles["Heading2"])])

    for match in result["matches"]:
        elements.append(Paragraph(escape(str(match["source_filename"])), styles["Heading3"]))
        for passage in match["passages"][:4]:
            elements.append(Paragraph(f"Suspicious: {escape(str(passage['suspicious']))}", styles["BodyText"]))
            elements.append(Paragraph(f"Source: {escape(str(passage['source']))}", styles["BodyText"]))
            elements.append(Spacer(1, 8))

    doc.build(elements)
    return buffer.getvalue()
