from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import create_app


def test_multi_model_registry_and_best_selection():
    app = create_app()
    with TestClient(app) as tc:
        avail = tc.get("/api/models/available")
        assert avail.status_code == 200
        body = avail.json()
        assert body["total"] == 3
        assert body["loaded_count"] == 3
        assert {m["model_key"] for m in body["models"]} == {"catboost", "xgboost", "lightgbm"}

        health = tc.get("/api/models/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        for crit in ("balanced", "roc_auc", "f1_score", "speed"):
            best = tc.get("/api/models/best", params={"criterion": crit})
            assert best.status_code == 200
            b = best.json()
            assert b["criterion"] == crit
            assert b["selected_model"]["loaded"] is True
            assert len(b["ranking"]) == 3

        assert tc.get("/api/models/best", params={"criterion": "invalid"}).status_code == 400

        comp = tc.get("/api/models/comparison").json()
        assert comp["available"] is True
        assert "metric_leaders" in comp
        assert comp["metric_leaders"]["roc_auc"] == "CatBoostClassifier"
        assert comp["metric_leaders"]["f1_score"] == "XGBoostClassifier"


def test_unified_multi_model_prediction_and_compare_all():
    app = create_app()
    with TestClient(app) as tc:
        payload = {
            "departure_date": "2024-01-15",
            "train_number": "12394",
            "departure_hour": 17,
            "month": 1,
            "zone": "ECR",
            "incoming_rake_status": "Delayed (30-60m)",
            "season": "Winter",
        }

        for model_key in ("catboost", "xgboost", "lightgbm", "best"):
            resp = tc.post(
                "/api/predict/multi-model",
                json={"model": model_key, "criterion": "balanced", **payload},
            )
            assert resp.status_code == 200
            res = resp.json()
            assert res["source"] == "trained_model"
            assert res["prediction"]["class"] in {"Delayed", "On Time"}
            assert res["inference_time_ms"] >= 0
            if model_key == "best":
                assert "best_selection_reason" in res

        # Invalid model key returns 422 Pydantic validation error
        assert tc.post("/api/predict/multi-model", json={"model": "unknown_ml"}).status_code == 422

        # Compare All Models executes all 3 independently
        cmp_resp = tc.post("/api/predict/compare-all", json=payload)
        assert cmp_resp.status_code == 200
        cmp_body = cmp_resp.json()
        assert cmp_body["models_available"] == 3
        assert len(cmp_body["results"]) == 3
        assert all(r["available"] is True and r["prediction"] in {"Delayed", "On Time"} for r in cmp_body["results"])
        assert "agreement" in cmp_body
        assert "calibration_note" in cmp_body
