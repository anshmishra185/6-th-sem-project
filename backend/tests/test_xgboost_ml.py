from __future__ import annotations

from pathlib import Path

import pandas as pd
from fastapi.testclient import TestClient

from app.main import create_app
from app.ml.preprocessing import FEATURE_COLUMNS
from app.ml.xgboost.model_loader import XGBoostModelLoader, reset_xgboost_loader
from app.ml.xgboost.preprocessing import (
    XGB_ENCODER_PATH,
    XGB_METADATA_PATH,
    XGB_MODEL_PATH,
    transform_for_xgboost,
)


def test_xgboost_files_exist_and_load():
    assert XGB_MODEL_PATH.is_file(), f"Missing {XGB_MODEL_PATH}"
    assert XGB_ENCODER_PATH.is_file(), f"Missing {XGB_ENCODER_PATH}"
    assert XGB_METADATA_PATH.is_file(), f"Missing {XGB_METADATA_PATH}"

    loader = XGBoostModelLoader(XGB_MODEL_PATH, XGB_ENCODER_PATH, XGB_METADATA_PATH)
    assert loader.load(force=True) is True
    assert loader.is_ready is True
    assert loader.metadata["model_name"] == "XGBoostClassifier"
    assert loader.metadata["feature_columns"] == FEATURE_COLUMNS


def test_xgboost_preprocessing_handles_unknown_categories():
    loader = XGBoostModelLoader(XGB_MODEL_PATH, XGB_ENCODER_PATH, XGB_METADATA_PATH)
    loader.load(force=True)
    df = pd.DataFrame(
        [{"train_number": "99999", "train_type": "UnseenType", "zone_abbr": "UNSEEN"}]
    )
    X = transform_for_xgboost(df, loader.metadata["training_feature_defaults"], loader.encoder)
    assert list(X.columns) == FEATURE_COLUMNS
    assert X.isna().sum().sum() == 0


def test_xgboost_api_and_catboost_coexistence():
    reset_xgboost_loader(None)
    app = create_app()
    with TestClient(app) as tc:
        assert tc.get("/api/models/xgboost/status").json()["available"] is True
        assert tc.get("/api/predict/xgboost/health").json()["model_loaded"] is True
        assert tc.get("/api/models/xgboost/metadata").status_code == 200

        payload = {
            "departure_date": "2024-01-15",
            "train_number": "12394",
            "departure_hour": 17,
            "month": 1,
            "zone": "ECR",
            "incoming_rake_status": "Delayed (30-60m)",
            "season": "Winter",
        }
        xgb_res = tc.post("/api/predict/xgboost/classification", json=payload)
        assert xgb_res.status_code == 200
        body = xgb_res.json()
        assert body["source"] == "trained_model"
        assert body["model"]["name"] == "XGBoostClassifier"
        assert body["prediction"]["class"] in {"Delayed", "On Time"}
        assert 0.0 <= body["prediction"]["probability"] <= 1.0

        # Ensure existing CatBoost endpoint still works seamlessly
        cb_res = tc.post("/api/predict/classification", json=payload)
        assert cb_res.status_code == 200
        assert cb_res.json()["model"]["name"] == "CatBoostClassifier"

        # Invalid inputs return clean 400
        assert tc.post("/api/predict/xgboost/classification", json={"departure_hour": "bad"}).status_code == 400
        assert tc.post("/api/predict/xgboost/classification", json={"month": 15}).status_code == 400
        assert tc.post("/api/predict/xgboost/classification", json={}).status_code == 400

        # Multi-model comparison lists both CatBoost and XGBoost
        comp = tc.get("/api/models/comparison").json()
        assert comp["available"] is True
        names = {m["model_name"] for m in comp["models"]}
        assert "CatBoostClassifier" in names
        assert "XGBoostClassifier" in names


def test_xgboost_missing_model_returns_503(tmp_path: Path):
    loader = XGBoostModelLoader(
        model_path=tmp_path / "missing.json",
        encoder_path=tmp_path / "missing.joblib",
        metadata_path=tmp_path / "missing.json",
    )
    reset_xgboost_loader(loader)
    app = create_app()
    with TestClient(app) as tc:
        assert tc.get("/api/models/xgboost/status").json()["available"] is False
        assert tc.post("/api/predict/xgboost/classification", json={"train_number": "12952"}).status_code == 503
    reset_xgboost_loader(None)
