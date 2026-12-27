from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import OrdinalEncoder

from app.ml.preprocessing import (
    CATEGORICAL_FEATURES,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    map_frontend_form_to_features,
    preprocess_dataframe,
)

BACKEND_ROOT = Path(__file__).resolve().parents[3]
TRAINED_MODELS_DIR = BACKEND_ROOT / "trained_models"
XGB_MODEL_PATH = TRAINED_MODELS_DIR / "xgboost_delay_classifier.json"
XGB_ENCODER_PATH = TRAINED_MODELS_DIR / "xgboost_encoder.joblib"
XGB_METADATA_PATH = TRAINED_MODELS_DIR / "xgboost_metadata.json"


def fit_xgboost_encoder(train_df: pd.DataFrame, defaults: Dict[str, Any]) -> OrdinalEncoder:
    """Fit OrdinalEncoder strictly on the training split only."""
    cleaned = preprocess_dataframe(train_df, defaults)
    encoder = OrdinalEncoder(
        handle_unknown="use_encoded_value",
        unknown_value=-1,
        dtype=np.float32,
    )
    encoder.fit(cleaned[CATEGORICAL_FEATURES])
    return encoder


def transform_for_xgboost(
    df: pd.DataFrame,
    defaults: Dict[str, Any],
    encoder: OrdinalEncoder,
) -> pd.DataFrame:
    """Apply identical deterministic transformations & saved training encoder."""
    cleaned = preprocess_dataframe(df, defaults)
    cat_encoded = encoder.transform(cleaned[CATEGORICAL_FEATURES])
    cat_df = pd.DataFrame(cat_encoded, columns=CATEGORICAL_FEATURES, index=cleaned.index)
    num_df = cleaned[NUMERIC_FEATURES].astype(np.float32)
    out = pd.concat([cat_df, num_df], axis=1)[FEATURE_COLUMNS]
    return out


def save_encoder(encoder: OrdinalEncoder, path: Path = XGB_ENCODER_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(encoder, path)


def load_encoder(path: Path = XGB_ENCODER_PATH) -> OrdinalEncoder:
    return joblib.load(path)


def prepare_payload_for_xgboost(
    payload: Dict[str, Any],
    defaults: Dict[str, Any],
    zone_lookup: Dict[str, Dict[str, Any]],
) -> Tuple[Dict[str, Any], list[str]]:
    return map_frontend_form_to_features(payload, defaults, zone_lookup)
