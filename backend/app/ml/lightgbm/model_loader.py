from __future__ import annotations

import json
from pathlib import Path
from threading import Lock
from typing import Any, Dict, Optional

from app.core.logging import logger
from app.ml.lightgbm.preprocessing import LGB_METADATA_PATH, LGB_MODEL_PATH


class LightGBMModelLoader:
    """Thread-safe lazy singleton loader for the trained LightGBM Booster artefact."""

    def __init__(
        self,
        model_path: Path = LGB_MODEL_PATH,
        metadata_path: Path = LGB_METADATA_PATH,
    ) -> None:
        self.model_path = model_path
        self.metadata_path = metadata_path
        self._lock = Lock()
        self._model: Any = None
        self._metadata: Optional[Dict[str, Any]] = None
        self._load_error: Optional[str] = None
        self._loaded = False

    def load(self, force: bool = False) -> bool:
        with self._lock:
            if self._loaded and not force:
                return self._model is not None

            self._loaded = True
            self._model = None
            self._metadata = None
            self._load_error = None

            for p, label in (
                (self.model_path, "LightGBM model file"),
                (self.metadata_path, "LightGBM metadata file"),
            ):
                if not p.is_file():
                    self._load_error = f"{label} not found at {p}."
                    logger.warning(self._load_error)
                    return False

            try:
                import lightgbm as lgb

                booster = lgb.Booster(model_file=str(self.model_path))
                metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))

                self._model = booster
                self._metadata = metadata
                logger.info(
                    "Loaded LightGBMClassifier v%s from %s",
                    metadata.get("version", "1.0"),
                    self.model_path.name,
                )
                return True
            except Exception as exc:
                self._load_error = f"Failed to load LightGBM model: {exc}"
                logger.exception(self._load_error)
                return False

    @property
    def is_ready(self) -> bool:
        if not self._loaded:
            self.load()
        return self._model is not None and self._metadata is not None

    @property
    def model(self) -> Any:
        if not self._loaded:
            self.load()
        return self._model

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


_lgb_loader: Optional[LightGBMModelLoader] = None


def get_lightgbm_loader() -> LightGBMModelLoader:
    global _lgb_loader
    if _lgb_loader is None:
        _lgb_loader = LightGBMModelLoader()
    return _lgb_loader


def reset_lightgbm_loader(loader: Optional[LightGBMModelLoader] = None) -> None:
    global _lgb_loader
    _lgb_loader = loader
