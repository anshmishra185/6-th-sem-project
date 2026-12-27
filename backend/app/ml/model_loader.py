from __future__ import annotations

from pathlib import Path
from threading import Lock
from typing import Any, Dict, Optional

from app.core.logging import logger
from app.ml.model_metadata import (
    METADATA_FILE_PATH,
    MODEL_FILE_PATH,
    load_model_metadata,
)


class CatBoostModelLoader:
    """Thread-safe singleton loader for the trained CatBoostClassifier artefact."""

    def __init__(
        self,
        model_path: Path = MODEL_FILE_PATH,
        metadata_path: Path = METADATA_FILE_PATH,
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

            if not self.model_path.is_file():
                self._load_error = f"Trained model file not found at {self.model_path}."
                logger.warning(self._load_error)
                return False

            if not self.metadata_path.is_file():
                self._load_error = f"Model metadata file not found at {self.metadata_path}."
                logger.warning(self._load_error)
                return False

            try:
                from catboost import CatBoostClassifier

                model = CatBoostClassifier()
                model.load_model(str(self.model_path))
                metadata = load_model_metadata(self.metadata_path)
                if not metadata:
                    self._load_error = "Model metadata JSON could not be parsed."
                    return False

                self._model = model
                self._metadata = metadata
                logger.info(
                    "Loaded CatBoostClassifier v%s from %s",
                    metadata.get("version", "1.0"),
                    self.model_path.name,
                )
                return True
            except Exception as exc:
                self._load_error = f"Failed to load CatBoost model: {exc}"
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


_loader: Optional[CatBoostModelLoader] = None


def get_model_loader() -> CatBoostModelLoader:
    global _loader
    if _loader is None:
        _loader = CatBoostModelLoader()
    return _loader


def reset_model_loader(loader: Optional[CatBoostModelLoader] = None) -> None:
    """Helper for isolated unit tests."""
    global _loader
    _loader = loader
