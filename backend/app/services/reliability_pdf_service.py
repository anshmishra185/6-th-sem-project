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
from reportlab.platypus import Image, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.timezone_utils import format_ist_datetime, utc_now
from app.services.calibration_service import PLOTS_DIR
from app.services.reliability_service import ReliabilityService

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


class _RelCanvas(canvas.Canvas):
    def __init__(self, *args, gen_label: str = "", **kwargs):
        super().__init__(*args, **kwargs)
        self._states: List[dict] = []
        self._gen = gen_label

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
                self.drawString(ML, PAGE_H - 10.8 * mm, "RAILAI 2.0  |  PREDICTION RELIABILITY & UNCERTAINTY REPORT")
                self.setFont("Helvetica", 7.3)
                self.setFillColor(C_MUTED)
                self.drawRightString(PAGE_W - MR, PAGE_H - 10.8 * mm, "Calibration & Conformal Intervals")
                self.setStrokeColor(C_BORDER)
                self.setLineWidth(0.6)
                self.line(ML, 12 * mm, PAGE_W - MR, 12 * mm)
                self.setFont("Helvetica", 7.1)
                self.setFillColor(C_MUTED)
                self.drawString(ML, 8.2 * mm, f"Generated {self._gen} | Unseen 2023 Calibration & Held-Out 2024 Test")
                self.setFont("Helvetica-Bold", 7.4)
                self.setFillColor(C_NAVY)
                self.drawRightString(PAGE_W - MR, 8.2 * mm, f"Page {self._pageNumber} of {total}")
                self.restoreState()
            super().showPage()
        super().save()


def _img(path: Path, w: float, max_h: float) -> Optional[Image]:
    if not path.is_file():
        return None
    with PILImage.open(path) as im:
        iw, ih = im.size
    h = w * (ih / float(iw))
    rw = w
    if h > max_h:
        h = max_h
        rw = h * (iw / float(ih))
    return Image(str(path), width=rw, height=h)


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


class ReliabilityPdfService:
    """Generates RailAI_Prediction_Reliability_Report.pdf from verified 2023/2024 outputs."""

    def generate_pdf_bytes(self) -> bytes:
        summary = ReliabilityService().summary()
        clf = summary["classification"]
        reg = summary["regression"]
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
                                title="RailAI 2.0 — Prediction Reliability Report", author="RailAI 2.0")
        story: List[Any] = [Spacer(1, 1), PageBreak()]

        # Page 2: Overview & Split Methodology
        story += [
            Paragraph("SECTION 01 - RELIABILITY OVERVIEW", kicker),
            Paragraph("Module Overview & Zero-Leakage Calibration Splits", h1),
            Paragraph("Raw predicted probabilities from gradient-boosted trees do not necessarily equal true observed event frequencies, and point-estimate delay predictions carry no quantification of error spread. Phase 4 adds independent post-hoc <b>probability calibration</b> (classification) and <b>split conformal prediction intervals</b> (regression) without modifying any base model.", body),
            Paragraph("Strict Non-Overlapping Chronological Data Splits", h2),
        ]
        split_rows = [
            ["Split", "Date Range", "Rows", "Role"],
            ["Base Training", "2018–2022 (tail)", "250,000", "Trained all 3 classifiers & 3 regressors"],
            ["Early Stopping", "2023-09-20 to 2023-12-31", "60,000", "Base-model validation / early stopping"],
            ["Phase 4 Calibration", "2023-01-01 to 2023-04-12", "60,000", "STRICTLY UNSEEN — calibrator fit (40k/20k) & conformal q̂ (60k)"],
            ["Held-Out Test", "2024-01-01 to 2024-12-30", "214,247", "Untouched final evaluation (71.91% delayed)"],
        ]
        story.append(_tbl(split_rows, [CW * 0.21, CW * 0.25, CW * 0.12, CW * 0.42], font_size=7.3))
        story.append(Spacer(1, 7))
        story.append(callout("<b>Conceptual Distinction:</b> Raw Probability ≠ Calibrated Probability ≠ Prediction Correctness. Regression Prediction Intervals (for a single new journey) ≠ Confidence Intervals for the Mean. SHAP feature attributions are NOT uncertainty estimates."))
        story.append(PageBreak())

        # Page 3: Classification Calibration Metrics Table & Comparison Plot
        story += [
            Paragraph("SECTION 02 - CLASSIFICATION RELIABILITY", kicker),
            Paragraph("Classification Probability Calibration Results (2024 Test)", h1),
            Paragraph("Platt / Sigmoid scaling and Isotonic Regression were fitted on 40,000 unseen 2023 journeys and selected per model on 20,000 separate unseen 2023 journeys before untouched evaluation on all 214,247 journeys of 2024. ECE uses 10 equal-width bins.", body),
        ]
        if clf["available"]:
            rows = [["Model", "Method", "Brier Raw → Cal", "LogLoss Raw → Cal", "ECE Raw → Cal", "ROC-AUC"]]
            for m in clf["models"]:
                rm, cm = m["raw_metrics"], m["calibrated_metrics"]
                rows.append([
                    m["display_name"],
                    m["selected_method"],
                    f"{rm['brier_score']:.5f} → {cm['brier_score']:.5f}",
                    f"{rm['log_loss']:.5f} → {cm['log_loss']:.5f}",
                    f"{rm['ece']:.5f} → {cm['ece']:.5f}",
                    f"{cm['roc_auc']:.4f}",
                ])
            story.append(_tbl(rows, [CW * 0.20, CW * 0.14, CW * 0.20, CW * 0.20, CW * 0.17, CW * 0.09], font_size=6.8, hdr_bg=C_BLUE))
            story.append(Spacer(1, 6))
            im = _img(PLOTS_DIR / "clf_brier_ece_comparison.png", CW * 0.96, 86 * mm)
            if im:
                story.append(im)
                story.append(Paragraph("Held-out 2024 Brier Score and Expected Calibration Error (ECE): Raw vs Calibrated probabilities.", cap))
        story.append(PageBreak())

        # Pages 4-6: Per-model Reliability Diagram + Probability Distribution
        for key in ("catboost", "xgboost", "lightgbm"):
            story += [
                Paragraph(f"CLASSIFICATION CALIBRATION - {key.upper()}", kicker),
                Paragraph(f"{key.title()} Classifier — Reliability Diagram & Distribution", h1),
            ]
            im_r = _img(PLOTS_DIR / f"clf_{key}_reliability.png", CW * 0.88, 96 * mm)
            im_d = _img(PLOTS_DIR / f"clf_{key}_prob_dist.png", CW * 0.88, 86 * mm)
            if im_r:
                story.append(im_r)
                story.append(Paragraph(f"{key.title()} Classifier — Reliability diagram (predicted probability vs observed frequency).", cap))
            if im_d:
                story.append(im_d)
                story.append(Paragraph(f"{key.title()} Classifier — Raw vs calibrated probability distribution.", cap))
            story.append(PageBreak())

        # Page 7: Regression Conformal Prediction Results & Comparison Plot
        story += [
            Paragraph("SECTION 03 - REGRESSION UNCERTAINTY", kicker),
            Paragraph("Split Conformal Prediction Interval Evaluation (2024 Test)", h1),
            Paragraph("Symmetric absolute residuals computed on 60,000 strictly unseen 2023 rows provide finite-sample conformal quantiles q̂ at 80%, 90%, and 95% target coverage levels, evaluated on all 214,247 held-out 2024 journeys.", body),
        ]
        if reg["available"]:
            rows = [["Model", "Level", "q̂ (min)", "Empirical Cov.", "Mean Width", "Median Width", "Late Rake Cov."]]
            for m in reg["models"]:
                for lv in ("80", "90", "95"):
                    ev = m["coverage_evaluation"][lv]
                    rows.append([
                        m["display_name"],
                        f"{lv}%",
                        f"±{ev['q_hat_minutes']:.2f}",
                        f"{ev['empirical_coverage_pct']:.2f}%",
                        f"{ev['mean_interval_width_min']:.1f} m",
                        f"{ev['median_interval_width_min']:.1f} m",
                        f"{ev['group_coverage_by_rake']['late_incoming_rake']:.2f}%",
                    ])
            story.append(_tbl(rows, [CW * 0.22, CW * 0.08, CW * 0.12, CW * 0.15, CW * 0.14, CW * 0.14, CW * 0.15], font_size=7.0, hdr_bg=C_GREEN))
            story.append(Spacer(1, 6))
            im = _img(PLOTS_DIR / "reg_coverage_width_comparison.png", CW * 0.96, 86 * mm)
            if im:
                story.append(im)
                story.append(Paragraph("2024 Empirical coverage (%) vs mean prediction interval width (minutes) across 80%, 90%, and 95% targets.", cap))
        story.append(PageBreak())

        # Page 8: Regression 90% Interval Band Plots
        story += [
            Paragraph("REGRESSION INTERVAL VISUALISATION", kicker),
            Paragraph("90% Conformal Prediction Intervals (Held-Out 2024 Sample)", h1),
        ]
        for key in ("catboost", "xgboost", "lightgbm"):
            im = _img(PLOTS_DIR / f"reg_{key}_intervals90.png", CW * 0.92, 68 * mm)
            if im:
                story.append(im)
        story.append(PageBreak())

        # Page 9: Limitations, Assumptions & Conclusion
        story += [
            Paragraph("SECTION 04 - ASSUMPTIONS & CONCLUSION", kicker),
            Paragraph("Assumptions, Limitations & Conclusion", h1),
            Paragraph("Statistical Assumptions & Limitations", h2),
            Paragraph("• <b>Exchangeability:</b> Split conformal coverage assumes future journeys remain approximately exchangeable with the 2023 calibration distribution; severe operational shifts or policy changes can alter coverage.<br/>• <b>Marginal vs Conditional:</b> Global quantiles target marginal coverage across all journeys rather than identical coverage inside every rare sub-group.<br/>• <b>Bimodal Residuals:</b> The 0–14 min vs 37–579 min gap yields wide 90% intervals (~140–155 min) honestly reflecting pre-departure uncertainty.<br/>• <b>Calibrator vs SHAP:</b> Local SHAP values explain the original base model's raw output, not the post-hoc calibrator transform.", body),
            Spacer(1, 6),
            Paragraph("Conclusion", h2),
            Paragraph("RailAI 2.0 now pairs every classification prediction with verified post-hoc probability calibration and every regression estimate with finite-sample split conformal prediction intervals (80% / 90% / 95%), empowering transparent, statistically honest decision support.", body),
            Spacer(1, 10),
            callout(f"<b>End of Prediction Reliability Report</b><br/>Generated on {gen_ist} IST from strictly separated 2023 calibration & 2024 held-out test evaluations."),
        ]

        def _cover(c, d):
            c.saveState()
            c.setFillColor(C_NAVY)
            c.rect(0, 0, PAGE_W, PAGE_H, stroke=0, fill=1)
            c.setFillColor(C_CYAN)
            c.rect(0, 0, 5.5 * mm, PAGE_H, stroke=0, fill=1)
            c.setFont("Helvetica-Bold", 11)
            c.setFillColor(C_CYAN)
            c.drawString(22 * mm, PAGE_H - 42 * mm, "RAILAI 2.0  |  PHASE 4 DELIVERABLE")
            c.setFont("Helvetica-Bold", 28)
            c.setFillColor(colors.white)
            c.drawString(22 * mm, PAGE_H - 68 * mm, "Prediction Reliability")
            c.drawString(22 * mm, PAGE_H - 80 * mm, "& Uncertainty Report")
            c.setFont("Helvetica", 12)
            c.setFillColor(colors.HexColor("#CBD5E1"))
            c.drawString(22 * mm, PAGE_H - 96 * mm, "Probability Calibration & Split Conformal Prediction Across 6 Models")
            c.setStrokeColor(C_CYAN)
            c.setLineWidth(1.2)
            c.line(22 * mm, PAGE_H - 108 * mm, PAGE_W - 22 * mm, PAGE_H - 108 * mm)
            y = PAGE_H - 130 * mm
            for lbl, val in [
                ("Classification Calibration", "Platt Scaling vs Isotonic Regression (2023 unseen head)"),
                ("Regression Uncertainty", "Split Conformal Prediction (80% / 90% / 95% intervals)"),
                ("Evaluation Test Set", "Full 2024 held-out test set (214,247 journeys)"),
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
            c.drawString(22 * mm, 16 * mm, "Independent Academic Project — All calibration & coverage metrics measured on held-out 2024 data.")
            c.restoreState()

        doc.build(story, onFirstPage=_cover, canvasmaker=lambda *a, **k: _RelCanvas(*a, gen_label=f"{gen_ist} IST", **k))
        return buf.getvalue()
