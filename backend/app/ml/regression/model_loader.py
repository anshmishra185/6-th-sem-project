from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any, Dict, Optional

import joblib

from app.core.logging import logger

TRAINED_MODELS_DIR = Path(__file__).resolve().parent.parent.parent.parent / "trained_models"


def _load_json(path: Path) -> Optional[Dict[str, Any]]:
    if not path.is_file():
        return None
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


class _BaseRegressorLoader:
    model_key: str = ""
    model_name: str = ""
    model_filename: str = ""
    metadata_filename: str = ""
    schema_filename: str = ""

    def __init__(self, models_dir: Optional[Path] = None) -> None:
        self._models_dir = models_dir or TRAINED_MODELS_DIR
        self._lock = Lock()
        self._model: Any = None
        self._encoder: Any = None
        self._metadata: Optional[Dict[str, Any]] = None
        self._schema: Optional[Dict[str, Any]] = None
        self._load_error: Optional[str] = None
        self._attempted = False

    @property
    def is_ready(self) -> bool:
        if not self._attempted:
            self.load()
        return self._model is not None and self._metadata is not None

    @property
    def model(self) -> Any:
        if not self._attempted:
            self.load()
        return self._model

    @property
    def encoder(self) -> Any:
        if not self._attempted:
            self.load()
        return self._encoder

    @property
    def metadata(self) -> Optional[Dict[str, Any]]:
        if not self._attempted:
            self.load()
        return self._metadata

    @property
    def schema(self) -> Optional[Dict[str, Any]]:
        if not self._attempted:
            self.load()
        return self._schema

    @property
    def load_error(self) -> Optional[str]:
        if not self._attempted:
            self.load()
        return self._load_error

    def _load_artifact(self, model_path: Path) -> Any:
        raise NotImplementedError

    def load(self, force: bool = False) -> bool:
        with self._lock:
            if self._attempted and not force:
                return self._model is not None
            self._attempted = True
            self._load_error = None
            model_path = self._models_dir / self.model_filename
            meta_path = self._models_dir / self.metadata_filename
            schema_path = self._models_dir / self.schema_filename

            if not model_path.is_file() or not meta_path.is_file():
                self._model = None
                self._metadata = None
                self._schema = None
                self._load_error = f"{self.model_name} artifact or metadata is not available yet."
                return False

            try:
                self._model = self._load_artifact(model_path)
                self._metadata = _load_json(meta_path)
                self._schema = _load_json(schema_path)
                logger.info(
                    "Loaded %s v%s from %s",
                    self.model_name,
                    (self._metadata or {}).get("version", "1.0"),
                    self.model_filename,
                )
                return True
            except Exception as exc:
                self._model = None
                self._metadata = None
                self._schema = None
                self._load_error = f"Failed to load {self.model_name}: {type(exc).__name__}"
                logger.error("Failed loading %s: %s", self.model_name, exc)
                return False


class CatBoostRegressorLoader(_BaseRegressorLoader):
    model_key = "catboost"
    model_name = "CatBoostRegressor"
    model_filename = "catboost_regressor.cbm"
    metadata_filename = "catboost_regression_metadata.json"
    schema_filename = "catboost_regression_feature_schema.json"

    def _load_artifact(self, model_path: Path) -> Any:
        from catboost import CatBoostRegressor

        m = CatBoostRegressor()
        m.load_model(str(model_path))
        return m


class XGBoostRegressorLoader(_BaseRegressorLoader):
    model_key = "xgboost"
    model_name = "XGBoostRegressor"
    model_filename = "xgboost_regressor.json"
    metadata_filename = "xgboost_regression_metadata.json"
    schema_filename = "xgboost_regression_feature_schema.json"
    encoder_filename = "xgboost_regression_encoder.joblib"

    def _load_artifact(self, model_path: Path) -> Any:
        from xgboost import XGBRegressor

        enc_path = self._models_dir / self.encoder_filename
        if not enc_path.is_file():
            raise FileNotFoundError("Missing XGBoost regression encoder artifact")
        self._encoder = joblib.load(enc_path)
        m = XGBRegressor()
        m.load_model(str(model_path))
        return m


class LightGBMRegressorLoader(_BaseRegressorLoader):
    model_key = "lightgbm"
    model_name = "LightGBMRegressor"
    model_filename = "lightgbm_regressor.txt"
    metadata_filename = "lightgbm_regression_metadata.json"
    schema_filename = "lightgbm_regression_feature_schema.json"

    def _load_artifact(self, model_path: Path) -> Any:
        import lightgbm as lgb

        return lgb.Booster(model_file=str(model_path))


_cb_loader = CatBoostRegressorLoader()
_xgb_loader = XGBoostRegressorLoader()
_lgb_loader = LightGBMRegressorLoader()


def get_catboost_regressor_loader() -> CatBoostRegressorLoader:
    return _cb_loader


def get_xgboost_regressor_loader() -> XGBoostRegressorLoader:
    return _xgb_loader


def get_lightgbm_regressor_loader() -> LightGBMRegressorLoader:
    return _lgb_loader


def get_regressor_loader(model_key: str) -> _BaseRegressorLoader:
    mapping = {
        "catboost": _cb_loader,
        "xgboost": _xgb_loader,
        "lightgbm": _lgb_loader,
    }
    return mapping[model_key]
