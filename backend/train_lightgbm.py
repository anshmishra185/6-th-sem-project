"""
RailAI 2.0 — Third Real ML Model Training Script
Trains ONLY LightGBMClassifier on the EXACT SAME Kaggle dataset, target, features,
and chronological split as CatBoostClassifier and XGBoostClassifier.
Preserves all existing CatBoost and XGBoost files untouched.
"""
from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, Pool
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from xgboost import XGBClassifier

BACKEND_ROOT = Path(__file__).resolve().parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.ml.lightgbm.preprocessing import (
    LGB_METADATA_PATH,
    LGB_MODEL_PATH,
    fit_category_levels,
    transform_for_lightgbm,
)
from app.ml.model_metadata import METADATA_FILE_PATH as CB_META_PATH
from app.ml.model_metadata import MODEL_FILE_PATH as CB_MODEL_PATH
from app.ml.preprocessing import (
    CATEGORICAL_FEATURES,
    EXCLUDED_COLUMNS,
    FEATURE_COLUMNS,
    NUMERIC_FEATURES,
    TARGET_COLUMN,
    compute_training_defaults,
    compute_zone_lookup,
    preprocess_dataframe,
)
from app.ml.xgboost.preprocessing import (
    XGB_ENCODER_PATH,
    XGB_METADATA_PATH,
    XGB_MODEL_PATH,
    load_encoder,
    transform_for_xgboost,
)

REPORTS_DIR = BACKEND_ROOT / "reports"


def evaluate_probs(y_true: np.ndarray, probs: np.ndarray) -> dict:
    preds = (probs >= 0.5).astype(int)
    cm = confusion_matrix(y_true, preds)
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))
    return {
        "accuracy": round(float(accuracy_score(y_true, preds)), 4),
        "precision": round(float(precision_score(y_true, preds, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, preds, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, preds, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, probs)), 4),
        "confusion_matrix": {
            "true_negative": tn,
            "false_positive": fp,
            "false_negative": fn,
            "true_positive": tp,
        },
    }


def main() -> None:
    settings = get_settings()
    train_path = settings.train_csv_path
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    LGB_MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)

    print(f"[1/6] Loading Kaggle dataset from: {train_path}")
    df = pd.read_csv(train_path, low_memory=False)

    # EXACT same chronological split as CatBoost and XGBoost
    train_df = df[df["year"] <= 2022].sort_values("departure_date").tail(250_000).copy()
    val_df = df[df["year"] == 2023].sample(n=60_000, random_state=42).copy()
    test_2024_full = df[df["year"] == 2024].copy()
    train_check_df = df[df["year"] == 2022].sample(n=50_000, random_state=42).copy()

    print(
        f"      Train: {len(train_df):,} | Val (2023): {len(val_df):,} | "
        f"Test (2024 full held-out): {len(test_2024_full):,}"
    )

    print("[2/6] Fitting defaults & native category vocabulary strictly on training split...")
    defaults = compute_training_defaults(train_df)
    zone_lookup = compute_zone_lookup(train_df)
    category_levels = fit_category_levels(train_df, defaults)

    X_train = transform_for_lightgbm(train_df, defaults, category_levels)
    y_train = train_df[TARGET_COLUMN].astype(int).to_numpy()
    X_val = transform_for_lightgbm(val_df, defaults, category_levels)
    y_val = val_df[TARGET_COLUMN].astype(int).to_numpy()
    X_test = transform_for_lightgbm(test_2024_full, defaults, category_levels)
    y_test = test_2024_full[TARGET_COLUMN].astype(int).to_numpy()
    X_tr_check = transform_for_lightgbm(train_check_df, defaults, category_levels)
    y_tr_check = train_check_df[TARGET_COLUMN].astype(int).to_numpy()

    neg_count = int((y_train == 0).sum())
    pos_count = int((y_train == 1).sum())
    scale_pos_weight = round(neg_count / pos_count, 4)

    print("[3/6] Training LightGBM Booster (native categoricals, early stopping on 2023 AUC)...")
    params = {
        "objective": "binary",
        "metric": "auc",
        "boosting_type": "gbdt",
        "learning_rate": 0.05,
        "num_leaves": 63,
        "max_depth": 8,
        "min_child_samples": 40,
        "subsample": 0.85,
        "subsample_freq": 1,
        "colsample_bytree": 0.85,
        "reg_alpha": 0.2,
        "reg_lambda": 1.5,
        "scale_pos_weight": scale_pos_weight,
        "seed": 42,
        "n_jobs": -1,
        "verbose": -1,
    }
    train_set = lgb.Dataset(X_train, label=y_train, categorical_feature=CATEGORICAL_FEATURES)
    val_set = lgb.Dataset(
        X_val, label=y_val, categorical_feature=CATEGORICAL_FEATURES, reference=train_set
    )

    t_train = time.perf_counter()
    booster = lgb.train(
        params,
        train_set,
        num_boost_round=600,
        valid_sets=[val_set],
        callbacks=[
            lgb.early_stopping(stopping_rounds=45, verbose=True),
            lgb.log_evaluation(period=50),
        ],
    )
    train_seconds = round(time.perf_counter() - t_train, 2)
    best_iter = int(booster.best_iteration or 0)
    print(f"      Training finished in {train_seconds}s (best_iteration={best_iter})")

    print("[4/6] Evaluating LightGBM & computing exact 3-model held-out 2024 comparison...")
    t0 = time.perf_counter()
    lgb_test_probs = booster.predict(X_test, num_iteration=best_iter)
    lgb_ms = round((time.perf_counter() - t0) * 1000, 1)

    lgb_train_metrics = evaluate_probs(y_tr_check, booster.predict(X_tr_check, num_iteration=best_iter))
    lgb_val_metrics = evaluate_probs(y_val, booster.predict(X_val, num_iteration=best_iter))
    lgb_test_metrics = evaluate_probs(y_test, lgb_test_probs)

    cls_report = classification_report(
        y_test, (lgb_test_probs >= 0.5).astype(int), target_names=["On Time (0)", "Delayed (1)"], digits=4
    )
    print("      LGB VAL  (2023):", lgb_val_metrics)
    print("      LGB TEST (2024 full):", lgb_test_metrics, f"inference_ms={lgb_ms}")

    comparison = [
        {"model": "LightGBMClassifier v1.0", **lgb_test_metrics, "batch_inference_ms_214k": lgb_ms},
    ]

    if CB_MODEL_PATH.is_file() and CB_META_PATH.is_file():
        cb_meta = json.loads(CB_META_PATH.read_text(encoding="utf-8"))
        cb_model = CatBoostClassifier()
        cb_model.load_model(str(CB_MODEL_PATH))
        X_cb = preprocess_dataframe(test_2024_full, cb_meta["training_feature_defaults"])
        cat_idx = [FEATURE_COLUMNS.index(c) for c in CATEGORICAL_FEATURES]
        pool_cb = Pool(X_cb, y_test, cat_features=cat_idx)
        t_cb = time.perf_counter()
        cb_probs = cb_model.predict_proba(pool_cb)[:, 1]
        cb_ms = round((time.perf_counter() - t_cb) * 1000, 1)
        comparison.append(
            {"model": "CatBoostClassifier v1.0", **evaluate_probs(y_test, cb_probs), "batch_inference_ms_214k": cb_ms}
        )

    if XGB_MODEL_PATH.is_file() and XGB_ENCODER_PATH.is_file() and XGB_METADATA_PATH.is_file():
        xgb_meta = json.loads(XGB_METADATA_PATH.read_text(encoding="utf-8"))
        xgb_model = XGBClassifier()
        xgb_model.load_model(str(XGB_MODEL_PATH))
        xgb_enc = load_encoder(XGB_ENCODER_PATH)
        X_xgb = transform_for_xgboost(test_2024_full, xgb_meta["training_feature_defaults"], xgb_enc)
        t_x = time.perf_counter()
        xgb_probs = xgb_model.predict_proba(X_xgb)[:, 1]
        xgb_ms = round((time.perf_counter() - t_x) * 1000, 1)
        comparison.append(
            {"model": "XGBoostClassifier v1.0", **evaluate_probs(y_test, xgb_probs), "batch_inference_ms_214k": xgb_ms}
        )

    print("      3-MODEL COMPARISON:", comparison)

    # Feature importance (gain)
    gains = booster.feature_importance(importance_type="gain")
    total_gain = float(gains.sum()) or 1.0
    imp_pairs = sorted(
        zip(FEATURE_COLUMNS, [float(v) / total_gain for v in gains]),
        key=lambda x: x[1],
        reverse=True,
    )
    norm_importances = [{"feature": f, "importance": round(v, 4)} for f, v in imp_pairs[:12]]

    print("[5/6] Saving LightGBM model & metadata...")
    booster.save_model(str(LGB_MODEL_PATH), num_iteration=best_iter)

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "model_name": "LightGBMClassifier",
        "version": "1.0",
        "task": "classification",
        "target_column": TARGET_COLUMN,
        "target_class_mapping": {"0": "On Time", "1": "Delayed"},
        "trained_at": trained_at,
        "training_time_seconds": train_seconds,
        "best_iteration": best_iter,
        "batch_inference_ms_214k": lgb_ms,
        "dataset": {
            "source_file": train_path.name,
            "total_csv_rows": len(df),
            "train_rows_used": len(train_df),
            "val_rows_used": len(val_df),
            "test_rows_used": len(test_2024_full),
            "split_strategy": "Chronological (Train: 2018–2022, Val: 2023, Held-Out Test: 2024 full)",
        },
        "hyperparameters": params,
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_COLUMNS,
        "category_levels": category_levels,
        "training_feature_defaults": defaults,
        "zone_lookup": zone_lookup,
        "train_sample_metrics": lgb_train_metrics,
        "validation_metrics": lgb_val_metrics,
        "test_metrics": lgb_test_metrics,
        "three_model_comparison_2024": comparison,
        "feature_importance_gain": norm_importances,
        "is_calibrated": False,
        "notes": (
            "Third real RailAI 2.0 ML model (LightGBMClassifier v1.0). "
            "Trained on identical dataset, features, and chronological split as CatBoost and XGBoost. "
            "Probabilities are raw uncalibrated outputs."
        ),
    }
    LGB_METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    # Save training report
    table_rows = "\n".join(
        f"| **{c['model']}** | {c['accuracy']:.4f} | {c['precision']:.4f} | {c['recall']:.4f} | {c['f1_score']:.4f} | {c['roc_auc']:.4f} | {c['batch_inference_ms_214k']:.1f} ms |"
        for c in comparison
    )
    report = f"""# RailAI 2.0 — LightGBM Classifier Training Report

**Trained At:** {trained_at}  
**Training Time:** {train_seconds}s | **Best Iteration:** {best_iter}  
**Model Artifact:** `backend/trained_models/lightgbm_delay_classifier.txt`  
**Metadata Artifact:** `backend/trained_models/lightgbm_metadata.json`

## 3-Model Comparison (Exact Same Full Held-Out 2024 Test Set — 214,247 rows)

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (214,247 rows) |
|---|---:|---:|---:|---:|---:|---:|
{table_rows}

## Classification Report (LightGBM — Held-Out 2024)
```text
{cls_report}
```

## Overfitting Check (Train 2022 Sample vs Held-Out 2024 Full)
- ROC-AUC gap: `{round(lgb_train_metrics['roc_auc'] - lgb_test_metrics['roc_auc'], 4)}`
- Accuracy gap: `{round(lgb_train_metrics['accuracy'] - lgb_test_metrics['accuracy'], 4)}`

## Top 12 Feature Importances (Gain)
""" + "\n".join(f"- `{item['feature']}`: {item['importance']:.4f}" for item in norm_importances) + "\n"
    (REPORTS_DIR / "lightgbm_training_report.md").write_text(report, encoding="utf-8")

    print("[6/6] Verifying LightGBM reload from disk...")
    reloaded = lgb.Booster(model_file=str(LGB_MODEL_PATH))
    p = float(reloaded.predict(X_test.iloc[:1])[0])
    print(f"      Reload OK! Sample test-row prob: {p:.4f}")
    print("DONE.")


if __name__ == "__main__":
    main()
