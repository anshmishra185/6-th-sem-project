from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any, Dict, Optional

from app.core.logging import logger
from app.ml.xgboost.preprocessing import (
    XGB_ENCODER_PATH,
    XGB_METADATA_PATH,
    XGB_MODEL_PATH,
    load_encoder,
)


class XGBoostModelLoader:
    """Thread-safe lazy singleton loader for the trained XGBClassifier artefact."""

    def __init__(
        self,
        model_path: Path = XGB_MODEL_PATH,
        encoder_path: Path = XGB_ENCODER_PATH,
        metadata_path: Path = XGB_METADATA_PATH,
    ) -> None:
        self.model_path = model_path
        self.encoder_path = encoder_path
        self.metadata_path = metadata_path
        self._lock = Lock()
        self._model: Any = None
        self._encoder: Any = None
        self._metadata: Optional[Dict[str, Any]] = None
        self._load_error: Optional[str] = None
        self._loaded = False

    def load(self, force: bool = False) -> bool:
        with self._lock:
            if self._loaded and not force:
                return self._model is not None

            self._loaded = True
            self._model = None
            self._encoder = None
            self._metadata = None
            self._load_error = None

            for p, label in (
                (self.model_path, "XGBoost model file"),
                (self.encoder_path, "XGBoost encoder file"),
                (self.metadata_path, "XGBoost metadata file"),
            ):
                if not p.is_file():
                    self._load_error = f"{label} not found at {p}."
                    logger.warning(self._load_error)
                    return False

            try:
                from xgboost import XGBClassifier

                model = XGBClassifier()
                model.load_model(str(self.model_path))
                encoder = load_encoder(self.encoder_path)
                metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))

                self._model = model
                self._encoder = encoder
                self._metadata = metadata
                logger.info(
                    "Loaded XGBoostClassifier v%s from %s",
                    metadata.get("version", "1.0"),
                    self.model_path.name,
                )
                return True
            except Exception as exc:
                self._load_error = f"Failed to load XGBoost model: {exc}"
                logger.exception(self._load_error)
                return False

    @property
    def is_ready(self) -> bool:
        if not self._loaded:
            self.load()
        return self._model is not None and self._encoder is not None and self._metadata is not None

    @property
    def model(self) -> Any:
        if not self._loaded:
            self.load()
        return self._model

    @property
    def encoder(self) -> Any:
        if not self._loaded:
            self.load()
        return self._encoder

    @property
    def metadata(self) -> Optional[Dict[str, Any]]:
        if not self._loaded:
            self.load()
        return self._metadata

    @property
    def load_error(self) -> Optional[str]:
        if not self._loaded:
            self.load()
        return self._load_error


_xgb_loader: Optional[XGBoostModelLoader] = None


def get_xgboost_loader() -> XGBoostModelLoader:
    global _xgb_loader
    if _xgb_loader is None:
        _xgb_loader = XGBoostModelLoader()
    return _xgb_loader


def reset_xgboost_loader(loader: Optional[XGBoostModelLoader] = None) -> None:
    global _xgb_loader
    _xgb_loader = loader
