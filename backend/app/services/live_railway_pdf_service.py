from __future__ import annotations

import io
from typing import Any, List

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.timezone_utils import format_ist_datetime, utc_now
from app.database.models import LiveTrainStatus, WeatherObservation
from app.services.live_railway.service import LiveRailwayService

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


class _LiveCanvas(canvas.Canvas):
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
                self.drawString(ML, PAGE_H - 10.8 * mm, "RAILAI 2.0  |  LIVE RAILWAY & WEATHER DATA INTEGRATION REPORT")
                self.setFont("Helvetica", 7.3)
                self.setFillColor(C_MUTED)
                self.drawRightString(PAGE_W - MR, PAGE_H - 10.8 * mm, "Phase 5 Audit & Status")
                self.setStrokeColor(C_BORDER)
                self.setLineWidth(0.6)
                self.line(ML, 12 * mm, PAGE_W - MR, 12 * mm)
                self.setFont("Helvetica", 7.1)
                self.setFillColor(C_MUTED)
                self.drawString(ML, 8.2 * mm, f"Generated {self._gen} | Honest Source Verification — Zero Fabricated Data")
                self.setFont("Helvetica-Bold", 7.4)
                self.setFillColor(C_NAVY)
                self.drawRightString(PAGE_W - MR, 8.2 * mm, f"Page {self._pageNumber} of {total}")
                self.restoreState()
            super().showPage()
        super().save()


def _tbl(rows: List[List[Any]], widths: List[float], font_size: float = 7.4, hdr_bg=C_NAVY) -> Table:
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
                ("TOPPADDING", (0, 0), (-1, -1), 3.6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.6),
                ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
            ]
        )
    )
    return t


class LiveRailwayPdfService:
    """Generates RailAI_Live_Railway_Data_Report.pdf from verified live provider status & DB rows."""

    def generate_pdf_bytes(self, db: Session) -> bytes:
        svc = LiveRailwayService()
        providers = svc.get_providers_status(db)
        freshness = svc.get_freshness_summary(db)
        gen_ist = format_ist_datetime(utc_now())

        recent_weather = list(
            db.execute(select(WeatherObservation).order_by(desc(WeatherObservation.retrieved_at)).limit(12)).scalars().all()
        )
        recent_status = list(
            db.execute(select(LiveTrainStatus).order_by(desc(LiveTrainStatus.retrieved_at)).limit(10)).scalars().all()
        )

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=ML, rightMargin=MR, topMargin=MT, bottomMargin=MB)
        base = getSampleStyleSheet()

        s_title = ParagraphStyle("T", parent=base["Heading1"], fontSize=23, leading=28, textColor=C_NAVY, alignment=TA_CENTER, spaceAfter=6)
        s_sub = ParagraphStyle("Sub", parent=base["Normal"], fontSize=11, leading=15, textColor=C_BLUE, alignment=TA_CENTER, spaceAfter=14)
        s_h2 = ParagraphStyle("H2", parent=base["Heading2"], fontSize=13, leading=17, textColor=C_NAVY, spaceBefore=6, spaceAfter=6)
        s_p = ParagraphStyle("P", parent=base["Normal"], fontSize=8.7, leading=12.6, textColor=C_TEXT, alignment=TA_JUSTIFY, spaceAfter=5)
        s_small = ParagraphStyle("Sm", parent=base["Normal"], fontSize=7.8, leading=10.8, textColor=C_MUTED, spaceAfter=4)

        story: List[Any] = []

        # Cover page
        story.append(Spacer(1, 24 * mm))
        badge = Table([["PHASE 5  •  LIVE RAILWAY & WEATHER DATA INTEGRATION"]], colWidths=[122 * mm])
        badge.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, -1), C_NAVY),
                    ("TEXTCOLOR", (0, 0), (-1, -1), C_CYAN),
                    ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.2),
                    ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                    ("TOPPADDING", (0, 0), (-1, -1), 6),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        badge.hAlign = "CENTER"
        story.append(badge)
        story.append(Spacer(1, 10 * mm))
        story.append(Paragraph("RAILAI 2.0", s_title))
        story.append(Paragraph("Live Railway Data Connector, Weather Telemetry<br/>& Data Integrity Verification Report", s_sub))
        story.append(Spacer(1, 10 * mm))

        meta_rows = [
            ["Field", "Value"],
            ["Project", "RailAI 2.0 — Explainable AI-Powered Railway Intelligence Platform"],
            ["Report Generated", gen_ist],
            ["Railway Provider Status", str(providers["railway_status"]).upper()],
            ["Weather Provider Status", str(providers["weather_status"]).upper()],
            ["Stored Weather Observations", str(freshness["weather_cache"]["stored_observations"])],
            ["Stored Live Train Records", str(freshness["railway_status_cache"]["stored_records"])],
            ["Data Integrity Policy", "Strict honesty — zero scraping, zero fabricated live records"],
        ]
        story.append(_tbl(meta_rows, [62 * mm, CW - 62 * mm], font_size=8.4))
        story.append(Spacer(1, 18 * mm))

        note = Table(
            [[Paragraph(
                "<b>Honesty Notice:</b> Official Indian Railways / CRIS / NTES / IRCTC do not publish a free "
                "self-serve public REST API. When no authorised railway API key is configured in <b>backend/.env</b>, "
                "RailAI 2.0 explicitly reports <i>not_configured</i> rather than scraping or mocking train positions. "
                "Real-time station weather observations are genuinely integrated via keyless <b>Open-Meteo</b> (CC-BY 4.0).",
                s_p,
            )]],
            colWidths=[CW],
        )
        note.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), C_SOFT_AMBER), ("BOX", (0, 0), (-1, -1), 0.7, C_AMBER), ("PADDING", (0, 0), (-1, -1), 8)]))
        story.append(note)
        story.append(PageBreak())

        # Page 2: Provider Audit & Status
        story.append(Paragraph("1. Configured & Audited Data Providers", s_h2))
        story.append(Paragraph(
            "Every external integration is isolated behind a typed adapter in <i>backend/app/services/live_railway/</i>. "
            "API credentials are read strictly from environment variables and are never returned in API responses or logs.",
            s_p,
        ))
        p_rows = [["Provider", "Type", "Auth", "Status", "Notes"]]
        for p in providers["providers"]:
            p_rows.append([
                Paragraph(f"<b>{p['display_name']}</b>", s_small),
                p["source_type"],
                "Key" if p["auth_required"] else "None",
                str(p["status"]).upper(),
                Paragraph(str(p.get("message", ""))[:130], s_small),
            ])
        story.append(_tbl(p_rows, [45 * mm, 16 * mm, 12 * mm, 25 * mm, CW - 98 * mm], font_size=7.0))
        story.append(Spacer(1, 6 * mm))

        story.append(Paragraph("2. Cache & Freshness Policy", s_h2))
        f_rows = [
            ["Cache Store", "Records", "Freshness", "TTL / Stale Policy", "Last Retrieved"],
            [
                "Live Train Status",
                str(freshness["railway_status_cache"]["stored_records"]),
                str(freshness["railway_status_cache"]["freshness_status"]).upper(),
                f"{freshness['policies']['railway_cache_ttl_seconds']}s / {freshness['policies']['railway_stale_after_seconds']}s",
                freshness["railway_status_cache"]["latest_retrieved_at_ist"] or "None",
            ],
            [
                "Station Weather (Open-Meteo)",
                str(freshness["weather_cache"]["stored_observations"]),
                str(freshness["weather_cache"]["freshness_status"]).upper(),
                f"{freshness['policies']['weather_cache_ttl_seconds']}s TTL",
                freshness["weather_cache"]["latest_retrieved_at_ist"] or "None",
            ],
        ]
        story.append(_tbl(f_rows, [46 * mm, 18 * mm, 26 * mm, 38 * mm, CW - 128 * mm], font_size=7.4))
        story.append(Spacer(1, 6 * mm))

        story.append(Paragraph("3. ML 40-Feature Compatibility Gate", s_h2))
        compat_box = Table(
            [[Paragraph(
                "All 6 trained RailAI 2.0 models (CatBoost, XGBoost, LightGBM × Classification/Regression) require "
                "<b>40 exact pre-departure features</b> (8 categorical + 32 numeric/binary). Raw live weather values "
                "(temperature, precipitation, wind speed) are <b>NOT</b> training features in the 40-feature schema. "
                "The <i>LiveMLCompatibilityService</i> therefore audits every live prediction payload and rejects "
                "incomplete vectors (HTTP 422) rather than fabricating missing locomotive, coach, rake, maintenance, "
                "or corridor reliability values.",
                s_p,
            )]],
            colWidths=[CW],
        )
        compat_box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), C_SOFT_BLUE), ("BOX", (0, 0), (-1, -1), 0.7, C_BLUE), ("PADDING", (0, 0), (-1, -1), 8)]))
        story.append(compat_box)
        story.append(PageBreak())

        # Page 3: Stored Live Weather & Railway Observations
        story.append(Paragraph("4. Recent Verified Weather Observations", s_h2))
        if recent_weather:
            w_rows = [["Station", "Temp (°C)", "Humidity (%)", "Precip (mm)", "Wind (km/h)", "Condition", "Retrieved"]]
            for w in recent_weather:
                w_rows.append([
                    f"{w.station_code} ({w.station_name[:18]})",
                    f"{w.temperature_c:.1f}" if w.temperature_c is not None else "—",
                    f"{w.relative_humidity_pct:.0f}" if w.relative_humidity_pct is not None else "—",
                    f"{w.precipitation_mm:.1f}" if w.precipitation_mm is not None else "—",
                    f"{w.wind_speed_kmh:.1f}" if w.wind_speed_kmh is not None else "—",
                    w.condition_label or "—",
                    format_ist_datetime(w.retrieved_at) or "—",
                ])
            story.append(_tbl(w_rows, [42 * mm, 17 * mm, 20 * mm, 19 * mm, 19 * mm, 31 * mm, CW - 148 * mm], font_size=7.0))
        else:
            story.append(Paragraph("No live weather observations stored in database yet. Call GET /api/live/weather?station=NDLS to fetch real Open-Meteo data.", s_p))

        story.append(Spacer(1, 7 * mm))
        story.append(Paragraph("5. Recent Live Train Status Snapshots", s_h2))
        if recent_status:
            r_rows = [["Train", "Current Station", "Status", "Delay (min)", "Source", "Retrieved"]]
            for r in recent_status:
                r_rows.append([
                    f"{r.train_number} {r.train_name or ''}".strip()[:24],
                    r.current_station_name or r.current_station_code or "—",
                    r.running_status or "—",
                    f"{r.reported_delay_minutes:.0f}" if r.reported_delay_minutes is not None else "—",
                    r.data_source,
                    format_ist_datetime(r.retrieved_at) or "—",
                ])
            story.append(_tbl(r_rows, [40 * mm, 34 * mm, 32 * mm, 18 * mm, 26 * mm, CW - 150 * mm], font_size=7.0))
        else:
            story.append(Paragraph(
                "No live train running status rows are stored because no authorised railway API provider "
                "is currently configured. Configure RAILWAY_PROVIDER and RAILWAY_API_KEY in backend/.env to enable live polling.",
                s_p,
            ))

        story.append(Spacer(1, 8 * mm))
        story.append(Paragraph("6. Activating an Authorised Railway Provider", s_h2))
        env_rows = [
            ["Environment Variable", "Purpose", "Default"],
            ["RAILWAY_PROVIDER", "none | rapidapi_irctc | custom_http", "none"],
            ["RAILWAY_API_KEY", "Secret key for authorised provider (never committed)", "(empty)"],
            ["RAILWAY_API_HOST", "Required for rapidapi_irctc adapter", "(empty)"],
            ["RAILWAY_API_BASE_URL", "Required for custom_http institutional endpoint", "(empty)"],
            ["WEATHER_PROVIDER", "open_meteo (keyless live) | openweather | none", "open_meteo"],
            ["LIVE_CACHE_TTL_SECONDS", "Fresh cache window before re-querying", "300"],
            ["LIVE_STALE_AFTER_SECONDS", "Threshold to mark cached records as stale/expired", "900"],
        ]
        story.append(_tbl(env_rows, [52 * mm, 92 * mm, CW - 144 * mm], font_size=7.2))

        doc.build(
            story,
            canvasmaker=lambda *args, **kwargs: _LiveCanvas(*args, gen_label=gen_ist, **kwargs),
        )
        return buf.getvalue()
