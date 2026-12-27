from __future__ import annotations

import io
from pathlib import Path
from typing import Any, Dict, List, Optional

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    Image,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.core.timezone_utils import format_ist_datetime, utc_now
from app.services.shap_service import SHAP_PLOTS_DIR, VALID_MODEL_KEYS, ShapCoreService

C_NAVY = colors.HexColor("#071B35")
C_BLUE = colors.HexColor("#145DA0")
C_CYAN = colors.HexColor("#00B4D8")
C_GREEN = colors.HexColor("#10B981")
C_AMBER = colors.HexColor("#F59E0B")
C_LIGHT = colors.HexColor("#F1F5F9")
C_SOFT_BLUE = colors.HexColor("#E0F2FE")
C_SOFT_AMBER = colors.HexColor("#FFFBEB")
C_BORDER = colors.HexColor("#CBD5E1")
C_TEXT = colors.HexColor("#0F172A")
C_MUTED = colors.HexColor("#64748B")

PAGE_W, PAGE_H = A4
ML, MR, MT, MB = 15 * mm, 15 * mm, 19 * mm, 17 * mm
CW = PAGE_W - ML - MR


class _XaiCanvas(canvas.Canvas):
    def __init__(self, *args, generated_label: str = "", **kwargs):
        super().__init__(*args, **kwargs)
        self._states: List[dict] = []
        self._gen = generated_label

    def showPage(self):
        self._states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total = len(self._states)
        for st in self._states:
            self.__dict__.update(st)
            if self._pageNumber > 1:
                self.saveState()
                self.setStrokeColor(C_CYAN)
                self.setLineWidth(0.8)
                self.line(ML, PAGE_H - 13 * mm, PAGE_W - MR, PAGE_H - 13 * mm)
                self.setFont("Helvetica-Bold", 7.6)
                self.setFillColor(C_NAVY)
                self.drawString(ML, PAGE_H - 10.8 * mm, "RAILAI 2.0  |  SHAP EXPLAINABLE AI REPORT")
                self.setFont("Helvetica", 7.3)
                self.setFillColor(C_MUTED)
                self.drawRightString(PAGE_W - MR, PAGE_H - 10.8 * mm, "6 Trained Models - Classification & Regression")
                self.setStrokeColor(C_BORDER)
                self.setLineWidth(0.6)
                self.line(ML, 12 * mm, PAGE_W - MR, 12 * mm)
                self.setFont("Helvetica", 7.1)
                self.setFillColor(C_MUTED)
                self.drawString(ML, 8.2 * mm, f"Generated {self._gen} | SHAP values explain model behaviour, not physical causation")
                self.setFont("Helvetica-Bold", 7.4)
                self.setFillColor(C_NAVY)
                self.drawRightString(PAGE_W - MR, 8.2 * mm, f"Page {self._pageNumber} of {total}")
                self.restoreState()
            super().showPage()
        super().save()


def _img(path: Path, width: float, max_h: float) -> Optional[Image]:
    if not path.is_file():
        return None
    with PILImage.open(path) as im:
        iw, ih = im.size
    h = width * (ih / float(iw))
    w = width
    if h > max_h:
        h = max_h
        w = h * (iw / float(ih))
    return Image(str(path), width=w, height=h)


def _tbl(rows: List[List[Any]], widths: List[float], font_size: float = 7.3, hdr_bg=C_NAVY) -> Table:
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), hdr_bg),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, 0), font_size),
                ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 1), (-1, -1), font_size - 0.15),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, C_LIGHT]),
                ("GRID", (0, 0), (-1, -1), 0.45, C_BORDER),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 3.4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.4),
                ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    return t


class ShapPdfService:
    """Generates dedicated RailAI_SHAP_Explainability_Report.pdf from real cached SHAP outputs."""

    def generate_pdf_bytes(self) -> bytes:
        core = ShapCoreService()
        gen_ist = format_ist_datetime(utc_now())
        base = getSampleStyleSheet()
        h1 = ParagraphStyle("h1", parent=base["Heading1"], fontName="Helvetica-Bold", fontSize=15.5, textColor=C_NAVY, spaceAfter=5, leading=19)
        h2 = ParagraphStyle("h2", parent=base["Heading2"], fontName="Helvetica-Bold", fontSize=10.5, textColor=C_BLUE, spaceBefore=7, spaceAfter=3, leading=13)
        kicker = ParagraphStyle("k", parent=base["Normal"], fontName="Helvetica-Bold", fontSize=7.4, textColor=C_CYAN, spaceAfter=1.5)
        body = ParagraphStyle("b", parent=base["Normal"], fontName="Helvetica", fontSize=8.6, textColor=C_TEXT, leading=12.2, spaceAfter=4.5, alignment=TA_JUSTIFY)
        cap = ParagraphStyle("c", parent=base["Normal"], fontName="Helvetica-Oblique", fontSize=7.3, textColor=C_MUTED, alignment=TA_CENTER, spaceBefore=1.5, spaceAfter=5)

        def callout(txt: str, bg=C_SOFT_BLUE, border=C_CYAN) -> Table:
            tb = Table([[Paragraph(txt, ParagraphStyle("co", parent=body, fontSize=8.0, spaceAfter=0))]], colWidths=[CW])
            tb.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), bg), ("LINEBEFORE", (0, 0), (0, -1), 3, border), ("PADDING", (0, 0), (-1, -1), 6.5)]))
            return tb

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=ML, rightMargin=MR, topMargin=MT, bottomMargin=MB,
                                title="RailAI 2.0 — SHAP Explainability Report", author="RailAI 2.0")
        story: List[Any] = [Spacer(1, 1), PageBreak()]

        # Page 2: Intro + SHAP Methodology + Model Matrix
        story += [
            Paragraph("SECTION 01 - EXPLAINABLE AI", kicker),
            Paragraph("Explainable AI Introduction & SHAP Methodology", h1),
            Paragraph("SHAP (SHapley Additive exPlanations) assigns each input feature an additive contribution value grounded in cooperative game theory. For every prediction, the baseline expected output plus the sum of all feature SHAP values reconstructs the exact raw model output.", body),
            Paragraph("Model-Specific Explanation Methodology & Output Scales", h2),
        ]
        m_rows = [["Task", "Model", "Explainer Method", "Output Scale", "Sample (2024)", "Max Additivity Err"]]
        status_list = core.list_models_status()["models"]
        caches: Dict[str, Dict[str, Any]] = {}
        for m in status_list:
            c = core.load_global_cache(m["task"], m["model_key"])
            if c:
                caches[f"{m['task']}_{m['model_key']}"] = c
            m_rows.append([
                m["task"].title(),
                m["model_name"],
                c["explainer_method"] if c else "Unavailable",
                "log-odds" if m["task"] == "classification" else "minutes",
                str(c["sample_size"]) if c else "—",
                f"{c['max_additivity_error']:.2e}" if c else "—",
            ])
        story.append(_tbl(m_rows, [CW * 0.14, CW * 0.21, CW * 0.29, CW * 0.11, CW * 0.11, CW * 0.14], font_size=6.7))
        story.append(Spacer(1, 7))
        story.append(callout("<b>Strict Output-Scale Separation:</b> Classification explanations quantify contributions to the <b>log-odds (margin)</b> of the Delayed class (<i>sigmoid(base + sum) = raw probability</i>). Regression explanations quantify contributions directly in <b>minutes</b> of predicted delay duration. Raw magnitudes are NEVER mixed across the two tasks."))
        story.append(Spacer(1, 7))
        story.append(Paragraph("Non-Causal Interpretation Disclaimer", h2))
        story.append(Paragraph("SHAP explanations describe how each trained tree ensemble mapped input features to its predicted output. High SHAP importance for features such as <i>late_incoming_rake</i> or <i>route_historical_ontime_pct</i> does NOT by itself establish physical real-world causation of a railway delay.", body))
        story.append(PageBreak())

        # Pages 3-4: Classification & Regression Feature Importance Comparisons
        for task, title, unit in (
            ("classification", "Classification Feature Importance Comparison (Log-Odds)", "mean |SHAP| (log-odds)"),
            ("regression", "Regression Feature Importance Comparison (Minutes)", "mean |SHAP| (minutes)"),
        ):
            cmp_data = core.get_comparison_importance(task, top_n=12)  # type: ignore[arg-type]
            story += [
                Paragraph(f"GLOBAL EXPLAINABILITY - {task.upper()}", kicker),
                Paragraph(title, h1),
                Paragraph(f"Computed from deterministic chronological held-out 2024 journeys (n=500) using exact model-specific TreeSHAP. Units: <b>{unit}</b>.", body),
            ]
            if cmp_data["available"]:
                rows = [["Rank", "Feature Name", "CatBoost", "XGBoost", "LightGBM"]]
                for i, r in enumerate(cmp_data["rows"], 1):
                    rows.append([str(i), r["feature"], f"{r['catboost']:.4f}", f"{r['xgboost']:.4f}", f"{r['lightgbm']:.4f}"])
                story.append(_tbl(rows, [CW * 0.08, CW * 0.44, CW * 0.16, CW * 0.16, CW * 0.16], font_size=7.4, hdr_bg=C_BLUE if task == "classification" else C_GREEN))
            else:
                story.append(callout("Global SHAP cache unavailable for this task.", C_SOFT_AMBER, C_AMBER))

            story.append(Spacer(1, 6))
            story.append(Paragraph("Top-Model Importance Bar Charts", h2))
            for k in VALID_MODEL_KEYS:
                im = _img(SHAP_PLOTS_DIR / f"{task}_{k}_importance_bar.png", CW * 0.88, 66 * mm)
                if im:
                    story.append(im)
                    story.append(Paragraph(f"{k.title()} ({task.title()}) — Top 15 features by mean |SHAP|", cap))
                    break
            story.append(PageBreak())

        # Pages 5-10: Per-Model Summary, Beeswarm & Waterfall Plots (6 models -> 2 plots per page)
        for task in ("classification", "regression"):
            for k in VALID_MODEL_KEYS:
                c = caches.get(f"{task}_{k}")
                title_name = c["model_name"] if c else f"{k.title()} ({task})"
                story += [
                    Paragraph(f"{task.upper()} MODEL EXPLANATION", kicker),
                    Paragraph(f"{title_name} — Summary & Beeswarm Plots", h1),
                ]
                im_sum = _img(SHAP_PLOTS_DIR / f"{task}_{k}_summary.png", CW * 0.94, 96 * mm)
                im_bee = _img(SHAP_PLOTS_DIR / f"{task}_{k}_beeswarm.png", CW * 0.94, 96 * mm)
                if im_sum:
                    story.append(im_sum)
                    story.append(Paragraph(f"{title_name} — SHAP Summary Plot ({c['unit'] if c else ''})", cap))
                if im_bee:
                    story.append(im_bee)
                    story.append(Paragraph(f"{title_name} — SHAP Beeswarm Plot (n={c['sample_size'] if c else 0} held-out 2024 journeys)", cap))
                if not im_sum and not im_bee:
                    story.append(callout("Plots unavailable for this model.", C_SOFT_AMBER, C_AMBER))
                story.append(PageBreak())

        # Waterfall gallery (2 pages: 3 Classification waterfalls, 3 Regression waterfalls)
        for task in ("classification", "regression"):
            story += [
                Paragraph(f"LOCAL EXPLAINABILITY - {task.upper()}", kicker),
                Paragraph(f"{task.title()} Individual Held-Out Waterfall Plots", h1),
                Paragraph("Representative held-out 2024 journeys showing baseline expected value, top feature shifts, and exact final model output.", body),
            ]
            for k in VALID_MODEL_KEYS:
                im_wf = _img(SHAP_PLOTS_DIR / f"{task}_{k}_waterfall_sample.png", CW * 0.88, 69 * mm)
                if im_wf:
                    story.append(im_wf)
            story.append(PageBreak())

        # Final Page: Limitations & Conclusion
        story += [
            Paragraph("SUMMARY & LIMITATIONS", kicker),
            Paragraph("Explanation Limitations & Conclusion", h1),
            Paragraph("Limitations of SHAP Explanations", h2),
            Paragraph("• SHAP measures feature attribution <b>inside the trained model</b> — it does not prove physical causality.<br/>• Feature rankings vary naturally between CatBoost (symmetric trees), XGBoost (depth-wise histograms), and LightGBM (leaf-wise native categoricals).<br/>• Correlated input features (e.g., <i>is_fog_risk</i>, <i>fog_risk_score</i>, and <i>season_severity_score</i>) can share credit differently across models.<br/>• Global plots reflect a deterministic 500-row chronological sample of the 214,247-row 2024 held-out test set.", body),
            Spacer(1, 6),
            Paragraph("Conclusion", h2),
            Paragraph("RailAI 2.0 now delivers mathematically verified exact TreeSHAP explanations across all six trained models (3 classifiers + 3 regressors). Users can inspect both global importance rankings and individual journey waterfalls interactively inside the Explainable AI Centre and download this dedicated academic PDF report at any time.", body),
            Spacer(1, 10),
            callout(f"<b>End of Explainable AI Report</b><br/>Generated dynamically on {gen_ist} IST from verified cached TreeSHAP evaluations of all six RailAI 2.0 models."),
        ]

        def _cover(c, d):
            c.saveState()
            c.setFillColor(C_NAVY)
            c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
            c.setFillColor(C_CYAN)
            c.rect(0, 0, 5.5 * mm, PAGE_H, stroke=0, fill=1)
            c.setFont("Helvetica-Bold", 11)
            c.setFillColor(C_CYAN)
            c.drawString(22 * mm, PAGE_H - 42 * mm, "RAILAI 2.0  |  PHASE 3 DELIVERABLE")
            c.setFont("Helvetica-Bold", 30)
            c.setFillColor(colors.white)
            c.drawString(22 * mm, PAGE_H - 68 * mm, "SHAP Explainable AI")
            c.drawString(22 * mm, PAGE_H - 81 * mm, "Analysis Report")
            c.setFont("Helvetica", 12)
            c.setFillColor(colors.HexColor("#CBD5E1"))
            c.drawString(22 * mm, PAGE_H - 96 * mm, "Global & Local Feature Attribution Across All 6 Trained Models")
            c.setStrokeColor(C_CYAN)
            c.setLineWidth(1.2)
            c.line(22 * mm, PAGE_H - 108 * mm, PAGE_W - 22 * mm, PAGE_H - 108 * mm)
            y = PAGE_H - 130 * mm
            for lbl, val in [
                ("Classification Models", "CatBoost, XGBoost & LightGBM Classifiers (log-odds scale)"),
                ("Regression Models", "CatBoost, XGBoost & LightGBM Regressors (minutes scale)"),
                ("Explainer Method", "Exact TreeSHAP (native ShapValues / pred_contribs / pred_contrib)"),
                ("Evaluation Sample", "Deterministic chronological 2024 held-out sample (n = 500)"),
                ("Generated On", f"{gen_ist} IST"),
            ]:
                c.setFont("Helvetica-Bold", 8.5)
                c.setFillColor(C_CYAN)
                c.drawString(22 * mm, y, lbl)
                c.setFont("Helvetica", 8.8)
                c.setFillColor(colors.white)
                c.drawString(70 * mm, y, val)
                y -= 8.5 * mm
            c.setFont("Helvetica", 7.8)
            c.setFillColor(colors.HexColor("#94A3B8"))
            c.drawString(22 * mm, 16 * mm, "Independent Academic Project — SHAP values explain model behaviour, not physical causation.")
            c.restoreState()

        doc.build(story, onFirstPage=_cover, canvasmaker=lambda *a, **k: _XaiCanvas(*a, generated_label=f"{gen_ist} IST", **k))
        return buf.getvalue()
