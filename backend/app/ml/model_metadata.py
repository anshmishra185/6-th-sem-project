from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, Optional

BACKEND_ROOT = Path(__file__).resolve().parents[2]
TRAINED_MODELS_DIR = BACKEND_ROOT / "trained_models"
MODEL_FILE_PATH = TRAINED_MODELS_DIR / "catboost_delay_classifier.cbm"
METADATA_FILE_PATH = TRAINED_MODELS_DIR / "model_metadata.json"


def save_model_metadata(metadata: Dict[str, Any], path: Path = METADATA_FILE_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")


def load_model_metadata(path: Path = METADATA_FILE_PATH) -> Optional[Dict[str, Any]]:
    if not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None
