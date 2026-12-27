from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd

from app.ml.preprocessing import (
    CATEGORICAL_FEATURES,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    map_frontend_form_to_features,
    preprocess_dataframe,
)

BACKEND_ROOT = Path(__file__).resolve().parents[3]
TRAINED_MODELS_DIR = BACKEND_ROOT / "trained_models"
LGB_MODEL_PATH = TRAINED_MODELS_DIR / "lightgbm_delay_classifier.txt"
LGB_METADATA_PATH = TRAINED_MODELS_DIR / "lightgbm_metadata.json"


def fit_category_levels(
    train_df: pd.DataFrame, defaults: Dict[str, Any]
) -> Dict[str, List[str]]:
    """Capture ordered categorical vocabulary strictly from the training split only."""
    cleaned = preprocess_dataframe(train_df, defaults)
    levels: Dict[str, List[str]] = {}
    for col in CATEGORICAL_FEATURES:
        levels[col] = sorted(cleaned[col].astype(str).unique().tolist())
    return levels


def transform_for_lightgbm(
    df: pd.DataFrame,
    defaults: Dict[str, Any],
    category_levels: Dict[str, List[str]],
) -> pd.DataFrame:
    """Apply identical deterministic transformations & native pandas category schema."""
    cleaned = preprocess_dataframe(df, defaults)
    out = pd.DataFrame(index=cleaned.index)
    for col in CATEGORICAL_FEATURES:
        cats = category_levels.get(col, [])
        out[col] = pd.Categorical(cleaned[col].astype(str), categories=cats)
    for col in NUMERIC_FEATURES:
        out[col] = cleaned[col].astype(np.float32)
    return out[FEATURE_COLUMNS]


def prepare_payload_for_lightgbm(
    payload: Dict[str, Any],
    defaults: Dict[str, Any],
    zone_lookup: Dict[str, Dict[str, Any]],
) -> Tuple[Dict[str, Any], list[str]]:
    return map_frontend_form_to_features(payload, defaults, zone_lookup)
