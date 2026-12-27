from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from app.main import create_app
from app.ml.inference_service import CatBoostInferenceService
from app.ml.model_loader import CatBoostModelLoader, reset_model_loader
from app.ml.model_metadata import METADATA_FILE_PATH, MODEL_FILE_PATH
from app.ml.preprocessing import FEATURE_COLUMNS, preprocess_dataframe
import pandas as pd


def test_trained_model_files_exist_and_load():
    assert MODEL_FILE_PATH.is_file(), f"Missing trained model at {MODEL_FILE_PATH}"
    assert METADATA_FILE_PATH.is_file(), f"Missing metadata at {METADATA_FILE_PATH}"

    loader = CatBoostModelLoader(MODEL_FILE_PATH, METADATA_FILE_PATH)
    assert loader.load(force=True) is True
    assert loader.is_ready is True
    assert loader.metadata["model_name"] == "CatBoostClassifier"
    assert loader.metadata["feature_columns"] == FEATURE_COLUMNS


def test_preprocessing_column_order_and_imputation():
    loader = CatBoostModelLoader(MODEL_FILE_PATH, METADATA_FILE_PATH)
    loader.load(force=True)
    defaults = loader.metadata["training_feature_defaults"]
    df = pd.DataFrame([{"train_number": "12952", "departure_hour": None, "zone_abbr": "WR"}])
    X = preprocess_dataframe(df, defaults)
    assert list(X.columns) == FEATURE_COLUMNS
    assert X.isna().sum().sum() == 0


def test_live_prediction_and_model_endpoints():
    reset_model_loader(None)
    app = create_app()
    with TestClient(app) as tc:
        # Health & status
        ph = tc.get("/api/predict/health")
        assert ph.status_code == 200
        assert ph.json()["model_loaded"] is True

        ms = tc.get("/api/models/status")
        assert ms.status_code == 200
        assert ms.json()["available"] is True
        assert ms.json()["details"]["classification"] == "loaded"
        assert ms.json()["details"]["regression"] == "not_configured"

        meta = tc.get("/api/models/metadata")
        assert meta.status_code == 200
        assert "validation_metrics" in meta.json()

        metrics = tc.get("/api/models/metrics")
        assert metrics.status_code == 200
        assert metrics.json()["available"] is True
        assert metrics.json()["classification"]["roc_auc"] is not None
        assert metrics.json()["regression"]["mae"] is None

        # Valid prediction using existing React PredictionForm payload shape
        resp = tc.post(
            "/api/predict/classification",
            json={
                "departure_date": "2024-01-15",
                "train_number": "12952",
                "origin_station": "NDLS",
                "destination_station": "MMCT",
                "departure_hour": 16,
                "distance_km": 1384,
                "scheduled_stops": 7,
                "day_of_week": "Monday",
                "month": 1,
                "zone": "WR",
                "incoming_rake_status": "Delayed (30-60m)",
                "season": "Winter",
            },
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] == "success"
        assert body["source"] == "trained_model"
        assert body["prediction"]["class"] in {"Delayed", "On Time"}
        assert 0.0 <= body["prediction"]["probability"] <= 1.0
        assert body["model"]["name"] == "CatBoostClassifier"
        assert body["is_calibrated_probability"] is False

        # Valid prediction using nested { "features": { ... } } schema
        resp2 = tc.post(
            "/api/predict/classification",
            json={
                "features": {
                    "train_number": "22436",
                    "train_type": "Vande Bharat Express",
                    "zone_abbr": "NR",
                    "departure_hour": 6,
                    "month": 3,
                    "year": 2024,
                    "late_incoming_rake": 0,
                }
            },
        )
        assert resp2.status_code == 200
        assert resp2.json()["source"] == "trained_model"

        # Invalid input validation
        bad = tc.post("/api/predict/classification", json={"departure_hour": 99})
        assert bad.status_code == 400


def test_missing_model_file_returns_503(tmp_path: Path):
    missing_loader = CatBoostModelLoader(
        model_path=tmp_path / "missing.cbm",
        metadata_path=tmp_path / "missing.json",
    )
    reset_model_loader(missing_loader)
    app = create_app()
    with TestClient(app) as tc:
        ph = tc.get("/api/predict/health")
        assert ph.json()["model_loaded"] is False
        resp = tc.post("/api/predict/classification", json={"train_number": "12952"})
        assert resp.status_code == 503
    reset_model_loader(None)
