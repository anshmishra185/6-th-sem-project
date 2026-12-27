from __future__ import annotations

from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from app.main import create_app
from app.ml.lightgbm.model_loader import LightGBMModelLoader, reset_lightgbm_loader
from app.ml.lightgbm.preprocessing import (
    LGB_METADATA_PATH,
    LGB_MODEL_PATH,
    transform_for_lightgbm,
)
from app.ml.preprocessing import FEATURE_COLUMNS


def test_lightgbm_files_exist_and_load():
    assert LGB_MODEL_PATH.is_file(), f"Missing {LGB_MODEL_PATH}"
    assert LGB_METADATA_PATH.is_file(), f"Missing {LGB_METADATA_PATH}"

    loader = LightGBMModelLoader(LGB_MODEL_PATH, LGB_METADATA_PATH)
    assert loader.load(force=True) is True
    assert loader.is_ready is True
    assert loader.metadata["model_name"] == "LightGBMClassifier"
    assert loader.metadata["feature_columns"] == FEATURE_COLUMNS


def test_lightgbm_preprocessing_handles_unknown_categories():
    loader = LightGBMModelLoader(LGB_MODEL_PATH, LGB_METADATA_PATH)
    loader.load(force=True)
    df = pd.DataFrame(
        [{"train_number": "99999", "train_type": "UnseenType", "zone_abbr": "UNSEEN"}]
    )
    X = transform_for_lightgbm(
        df,
        loader.metadata["training_feature_defaults"],
        loader.metadata["category_levels"],
    )
    assert list(X.columns) == FEATURE_COLUMNS


def test_lightgbm_api_and_three_model_coexistence():
    reset_lightgbm_loader(None)
    app = create_app()
    with TestClient(app) as tc:
        assert tc.get("/api/models/lightgbm/status").json()["available"] is True
        assert tc.get("/api/predict/lightgbm/health").json()["model_loaded"] is True
        assert tc.get("/api/models/lightgbm/metadata").status_code == 200

        payload = {
            "departure_date": "2024-01-15",
            "train_number": "12394",
            "departure_hour": 17,
            "month": 1,
            "zone": "ECR",
            "incoming_rake_status": "Delayed (30-60m)",
            "season": "Winter",
        }
        lgb_res = tc.post("/api/predict/lightgbm/classification", json=payload)
        assert lgb_res.status_code == 200
        body = lgb_res.json()
        assert body["source"] == "trained_model"
        assert body["model"]["name"] == "LightGBMClassifier"
        assert body["prediction"]["class"] in {"Delayed", "On Time"}
        assert 0.0 <= body["prediction"]["probability"] <= 1.0

        # Ensure CatBoost and XGBoost both continue working
        assert tc.post("/api/predict/classification", json=payload).status_code == 200
        assert tc.post("/api/predict/xgboost/classification", json=payload).status_code == 200

        # Validation checks
        assert tc.post("/api/predict/lightgbm/classification", json={"departure_hour": "bad"}).status_code == 400
        assert tc.post("/api/predict/lightgbm/classification", json={"month": 13}).status_code == 400
        assert tc.post("/api/predict/lightgbm/classification", json={}).status_code == 400

        # Multi-model comparison returns all 3 models
        comp = tc.get("/api/models/comparison").json()
        assert comp["available"] is True
        names = {m["model_name"] for m in comp["models"]}
        assert {"CatBoostClassifier", "XGBoostClassifier", "LightGBMClassifier"}.issubset(names)


def test_lightgbm_missing_model_returns_503(tmp_path: Path):
    loader = LightGBMModelLoader(
        model_path=tmp_path / "missing.txt",
        metadata_path=tmp_path / "missing.json",
    )
    reset_lightgbm_loader(loader)
    app = create_app()
    with TestClient(app) as tc:
        assert tc.get("/api/models/lightgbm/status").json()["available"] is False
        assert tc.post("/api/predict/lightgbm/classification", json={"train_number": "12952"}).status_code == 503
    reset_lightgbm_loader(None)
