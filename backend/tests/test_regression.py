from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app

MODELS_DIR = Path(__file__).resolve().parent.parent / "trained_models"


def test_regression_artifacts_exist_and_classifiers_preserved():
    # Classifiers remain intact
    for clf_file in (
        "catboost_delay_classifier.cbm",
        "xgboost_delay_classifier.json",
        "lightgbm_delay_classifier.txt",
    ):
        assert (MODELS_DIR / clf_file).is_file(), f"Classifier missing: {clf_file}"

    # All three regression artifacts + metadata + schema exist
    for reg_file in (
        "catboost_regressor.cbm",
        "catboost_regression_metadata.json",
        "catboost_regression_feature_schema.json",
        "xgboost_regressor.json",
        "xgboost_regression_encoder.joblib",
        "xgboost_regression_metadata.json",
        "xgboost_regression_feature_schema.json",
        "lightgbm_regressor.txt",
        "lightgbm_regression_metadata.json",
        "lightgbm_regression_feature_schema.json",
    ):
        p = MODELS_DIR / reg_file
        assert p.is_file() and p.stat().st_size > 0, f"Regressor artifact missing: {reg_file}"


def test_regression_endpoints_comparison_and_predictions():
    app = create_app()
    with TestClient(app) as tc:
        health = tc.get("/api/regression/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"
        assert health.json()["loaded_count"] == 3

        models_resp = tc.get("/api/regression/models")
        assert models_resp.status_code == 200
        assert models_resp.json()["loaded_count"] == 3

        status_resp = tc.get("/api/regression/models/status")
        assert status_resp.status_code == 200
        assert set(status_resp.json()["models"].keys()) == {"catboost", "xgboost", "lightgbm"}

        cmp_resp = tc.get("/api/regression/models/comparison")
        assert cmp_resp.status_code == 200
        cmp_body = cmp_resp.json()
        assert cmp_body["available"] is True
        assert cmp_body["task"] == "regression"
        assert len(cmp_body["models"]) == 3
        for m in cmp_body["models"]:
            assert m["mae"] is not None and m["mae"] > 0
            assert m["rmse"] is not None and m["rmse"] > 0
            assert m["r2"] is not None
            assert m["diagnostics"] is not None
            assert len(m["diagnostics"]["actual_vs_predicted_sample"]) > 0
            assert len(m["diagnostics"]["residual_histogram"]) > 0

        payload = {
            "departure_date": "2024-01-15",
            "train_number": "12394",
            "departure_hour": 17,
            "month": 1,
            "zone": "ECR",
            "incoming_rake_status": "Delayed (30-60m)",
            "season": "Winter",
        }

        for ep in (
            "/api/regression/catboost/predict",
            "/api/regression/xgboost/predict",
            "/api/regression/lightgbm/predict",
            "/api/predict/duration",
        ):
            r = tc.post(ep, json=payload)
            assert r.status_code == 200
            d = r.json()
            assert d["success"] is True
            assert d["prediction_type"] == "regression"
            assert d["unit"] == "minutes"
            assert d["predicted_delay_minutes"] >= 0
            assert d["timestamp"].endswith("+00:00")
            assert d["timezone"] == "Asia/Kolkata"
            assert "trained_models" not in str(d)

        unified = tc.post("/api/regression/predict", json={"model": "best", "criterion": "balanced", **payload})
        assert unified.status_code == 200
        assert "best_selection_reason" in unified.json()

        # Validation checks
        assert tc.post("/api/regression/predict", json={"model": "unknown_reg"}).status_code == 422
        assert tc.post("/api/regression/catboost/predict", json={"departure_hour": 99}).status_code == 400
        assert tc.post("/api/regression/xgboost/predict", json={"departure_date": "2025-02-29"}).status_code == 400

        # Persisted regression logs strictly keep observed_delay_minutes == None
        hist = tc.get("/api/regression/predictions?limit=10")
        assert hist.status_code == 200
        rows = hist.json()
        assert len(rows) > 0
        assert rows[0]["observed_delay_minutes"] is None
        assert rows[0]["prediction_type"] == "regression"


def test_regression_pdf_generation():
    import io
    from pypdf import PdfReader

    app = create_app()
    with TestClient(app) as tc:
        resp = tc.post("/api/regression/report/generate")
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        assert "RailAI_Regression_Analysis_Report.pdf" in resp.headers.get("content-disposition", "")
        raw = resp.content
        assert raw.startswith(b"%PDF-") and len(raw) > 50_000

        reader = PdfReader(io.BytesIO(raw))
        assert len(reader.pages) == 20, f"Expected 20 pages, got {len(reader.pages)}"

        full_text = ""
        for idx, page in enumerate(reader.pages, start=1):
            txt = page.extract_text() or ""
            assert len(txt.strip()) > 30, f"Page {idx} appears blank or nearly empty!"
            full_text += f"\n--- PAGE {idx} ---\n" + txt

        for required in (
            "RAILAI 2.0",
            "Executive Summary",
            "Table of Contents",
            "CatBoost Regressor",
            "XGBoost Regressor",
            "LightGBM Regressor",
            "33.757",
            "46.390",
            "0.5075",
            "263.6",
            "24.396",
            "Page 20 of 20",
        ):
            assert required in full_text, f"Missing expected PDF text: {required}"

        # GET convenience route returns valid PDF
        get_resp = tc.get("/api/regression/report/generate")
        assert get_resp.status_code == 200
        assert get_resp.content.startswith(b"%PDF-")
