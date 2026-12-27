from __future__ import annotations

import io
from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.main import create_app


def test_reliability_endpoints_metrics_and_intervals():
    app = create_app()
    payload = {
        "departure_date": "2024-01-15",
        "train_number": "12394",
        "departure_hour": 17,
        "month": 1,
        "zone": "ECR",
        "incoming_rake_status": "Delayed (30-60m)",
        "season": "Winter",
    }
    with TestClient(app) as tc:
        st = tc.get("/api/reliability/health")
        assert st.status_code == 200
        assert st.json()["status"] == "ok"
        assert st.json()["ready_count"] == 6

        summary = tc.get("/api/reliability/summary")
        assert summary.status_code == 200
        sb = summary.json()
        assert sb["classification"]["available"] is True
        assert sb["regression"]["available"] is True

        for mk in ("catboost", "xgboost", "lightgbm"):
            c_info = tc.get(f"/api/reliability/classification/{mk}/calibration").json()
            assert c_info["calibrated_metrics"]["ece"] < c_info["raw_metrics"]["ece"]

            cp = tc.post("/api/reliability/classification/predict", json={"model": mk, **payload})
            assert cp.status_code == 200
            cd = cp.json()
            assert 0.0 <= cd["raw_probability"] <= 1.0
            assert 0.0 <= cd["calibrated_probability"] <= 1.0
            assert cd["calibration_status"] == "available"

            for cov in (0.80, 0.90, 0.95):
                rp = tc.post("/api/reliability/regression/predict", json={"model": mk, "coverage_level": cov, **payload})
                assert rp.status_code == 200
                rd = rp.json()
                iv = rd["prediction_interval"]
                assert iv["lower"] <= rd["predicted_delay_minutes"] <= iv["upper"]
                assert iv["width"] >= 0

        # Invalid coverage level returns 400
        assert tc.post("/api/reliability/regression/predict", json={"model": "catboost", "coverage_level": 0.99}).status_code == 400
        # Plot route serves PNG
        img = tc.get("/api/reliability/plots/clf_catboost_reliability.png")
        assert img.status_code == 200 and img.content.startswith(b"\x89PNG")


def test_reliability_pdf_generation():
    app = create_app()
    with TestClient(app) as tc:
        resp = tc.post("/api/reliability/report/generate")
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        assert "RailAI_Prediction_Reliability_Report.pdf" in resp.headers.get("content-disposition", "")
        raw = resp.content
        assert raw.startswith(b"%PDF-") and len(raw) > 80_000
        reader = PdfReader(io.BytesIO(raw))
        assert len(reader.pages) >= 8
        for idx, p in enumerate(reader.pages, 1):
            assert len((p.extract_text() or "").strip()) > 30, f"Blank PDF page {idx}"
