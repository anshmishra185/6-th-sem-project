from __future__ import annotations

import io
from pathlib import Path

from fastapi.testclient import TestClient
from pypdf import PdfReader

from app.main import create_app


def test_xai_status_global_and_plots_all_six_models():
    app = create_app()
    with TestClient(app) as tc:
        h = tc.get("/api/xai/health")
        assert h.status_code == 200
        assert h.json()["status"] == "ok"
        assert h.json()["ready_count"] == 6

        st = tc.get("/api/xai/models/status")
        assert st.status_code == 200
        assert st.json()["ready_count"] == 6

        for task in ("classification", "regression"):
            cmp_r = tc.get(f"/api/xai/{task}/comparison")
            assert cmp_r.status_code == 200
            assert cmp_r.json()["available"] is True
            assert len(cmp_r.json()["rows"]) >= 10

            for mk in ("catboost", "xgboost", "lightgbm"):
                g = tc.get(f"/api/xai/{task}/{mk}/global")
                assert g.status_code == 200
                body = g.json()
                assert body["additivity_verified"] is True
                assert body["sample_size"] == 500
                assert len(body["feature_importance"]) == 40

                fi = tc.get(f"/api/xai/{task}/{mk}/feature-importance")
                assert fi.status_code == 200
                assert len(fi.json()["feature_importance"]) == 40

                pl = tc.get(f"/api/xai/{task}/{mk}/plots")
                assert pl.status_code == 200
                assert "summary" in pl.json()["plots"]
                assert "beeswarm" in pl.json()["plots"]

                img = tc.get(f"/api/xai/{task}/{mk}/plots/summary")
                assert img.status_code == 200
                assert img.headers["content-type"] == "image/png"
                assert img.content.startswith(b"\x89PNG")

        # Invalid model key returns 400
        assert tc.get("/api/xai/classification/unknown_model/global").status_code == 400


def test_xai_local_explanations_and_additivity_all_six_models():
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
        for task in ("classification", "regression"):
            for mk in ("catboost", "xgboost", "lightgbm"):
                r = tc.post(f"/api/xai/{task}/explain", json={"model": mk, **payload})
                assert r.status_code == 200
                d = r.json()
                assert d["success"] is True
                assert d["additivity_verified"] is True
                assert d["additivity_error"] < 1e-2
                assert d["waterfall_plot_data_uri"].startswith("data:image/png;base64,")
                assert d["contribution_bar_data_uri"].startswith("data:image/png;base64,")
                assert len(d["top_features"]) == 12
                if task == "classification":
                    assert d["predicted_class"] in {"Delayed", "On Time"}
                    assert d["unit"] == "log-odds"
                else:
                    assert d["predicted_delay_minutes"] >= 0
                    assert d["unit"] == "minutes"

        # Validation checks
        assert tc.post("/api/xai/classification/explain", json={"model": "invalid"}).status_code == 422
        assert tc.post("/api/xai/regression/explain", json={"model": "catboost", "departure_hour": 99}).status_code == 400
        assert tc.post("/api/xai/classification/explain", json={"model": "xgboost", "departure_date": "2025-02-29"}).status_code == 400


def test_xai_pdf_report_generation():
    app = create_app()
    with TestClient(app) as tc:
        resp = tc.post("/api/xai/report/generate")
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        assert "RailAI_SHAP_Explainability_Report.pdf" in resp.headers.get("content-disposition", "")
        raw = resp.content
        assert raw.startswith(b"%PDF-") and len(raw) > 100_000
        reader = PdfReader(io.BytesIO(raw))
        assert len(reader.pages) >= 12
        for idx, p in enumerate(reader.pages, 1):
            assert len((p.extract_text() or "").strip()) > 30, f"Blank PDF page {idx}"
