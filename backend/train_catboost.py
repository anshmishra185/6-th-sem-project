"""
RailAI 2.0 — First Real ML Model Training Script
Trains ONLY CatBoostClassifier on the real Kaggle Indian Railways dataset.
NO XGBoost, NO LightGBM, NO regression, NO SHAP, NO neural networks.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, Pool
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

BACKEND_ROOT = Path(__file__).resolve().parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings
from app.ml.model_metadata import (
    METADATA_FILE_PATH,
    MODEL_FILE_PATH,
    save_model_metadata,
)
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

REPORTS_DIR = BACKEND_ROOT / "reports"


def main() -> None:
    settings = get_settings()
    train_path = settings.train_csv_path
    test_path = settings.test_csv_path
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    MODEL_FILE_PATH.parent.mkdir(parents=True, exist_ok=True)

    print(f"[1/6] Loading Kaggle dataset from: {train_path}")
    df = pd.read_csv(train_path, low_memory=False)
    total_rows = len(df)
    dup_rows = int(df.duplicated().sum())
    dup_journey_ids = int(df["journey_id"].duplicated().sum()) if "journey_id" in df.columns else 0
    missing_summary = df.isna().sum()
    missing_nonzero = {k: int(v) for k, v in missing_summary[missing_summary > 0].items()}

    year_counts = {int(k): int(v) for k, v in df["year"].value_counts().sort_index().items()}
    class_counts = {int(k): int(v) for k, v in df[TARGET_COLUMN].value_counts().sort_index().items()}
    test_cols_count = len(pd.read_csv(test_path, nrows=1).columns) if test_path.is_file() else 0

    print(f"      Total rows: {total_rows:,} | Columns: {len(df.columns)} | Duplicates: {dup_rows}")
    print(f"      Year counts: {year_counts}")
    print(f"      Target ({TARGET_COLUMN}) balance: {class_counts}")

    # Write Phase 1 dataset_analysis.md
    analysis_md = f"""# RailAI 2.0 — Kaggle Dataset Analysis

**Generated:** {datetime.now(timezone.utc).isoformat()}  
**Source File:** `{train_path}`  
**Test File Columns:** {test_cols_count} (no target columns)

## Dataset Overview
- **Total Training Rows:** {total_rows:,}
- **Total Columns (Train CSV):** {len(df.columns)}
- **Exact Duplicate Rows:** {dup_rows}
- **Duplicate `journey_id`:** {dup_journey_ids}
- **Columns With Missing Values:** {len(missing_nonzero)} ({json.dumps(missing_nonzero) if missing_nonzero else "None"})

## Classification Target
- **Target Column:** `{TARGET_COLUMN}` (binary: `1` = arrived > 15 min late, `0` = on time)
- **Class Distribution:**
  - `0` (On Time): **{class_counts.get(0, 0):,}** ({(class_counts.get(0, 0) / total_rows * 100):.2f}%)
  - `1` (Delayed): **{class_counts.get(1, 0):,}** ({(class_counts.get(1, 0) / total_rows * 100):.2f}%)

## Rows by Year (Chronological Split Basis)
""" + "\n".join(f"- **{yr}:** {cnt:,} rows" for yr, cnt in year_counts.items()) + f"""

## Target Leakage & Excluded Columns
The following columns are **strictly excluded** from CatBoost model inputs:
- `journey_id`: unique row identifier
- `departure_date`: decomposed into calendar features (`year`, `month`, `day_of_week`, `departure_hour`, `season`)
- `primary_delay_cause`: **train-set-only target leakage**
- `delay_minutes`: **train-set-only target leakage** (target `is_delayed` is directly derived from it)
- `is_delayed`: target label

> **Transparency Note:** `route_historical_ontime_pct` is present in both `ir_train.csv` and `ir_test.csv` per the official Kaggle competition data dictionary ("based on past data"). It is retained for schema parity with the competition test set.

## Selected Input Features ({len(FEATURE_COLUMNS)} total)
- **Categorical ({len(CATEGORICAL_FEATURES)}):** {", ".join(f"`{c}`" for c in CATEGORICAL_FEATURES)}
- **Numerical / Binary ({len(NUMERIC_FEATURES)}):** {", ".join(f"`{c}`" for c in NUMERIC_FEATURES)}
"""
    (REPORTS_DIR / "dataset_analysis.md").write_text(analysis_md, encoding="utf-8")
    print("      Saved backend/reports/dataset_analysis.md")

    # Phase 2: Strict chronological split (Train <= 2022, Val = 2023, Test = 2024)
    print("[2/6] Performing chronological train / validation / test split...")
    train_df = df[df["year"] <= 2022].copy()
    val_df = df[df["year"] == 2023].copy()
    test_df = df[df["year"] == 2024].copy()

    # Cap train slice only if excessively huge for fast laptop CPU training while keeping chronological order
    # (Using up to 250,000 most recent training rows 2018-2022 keeps training sharp and fast on CPU)
    MAX_TRAIN_SAMPLE = 250_000
    MAX_VAL_SAMPLE = 60_000
    MAX_TEST_SAMPLE = 60_000
    full_train_rows = len(train_df)
    full_val_rows = len(val_df)
    full_test_rows = len(test_df)

    if len(train_df) > MAX_TRAIN_SAMPLE:
        train_df = train_df.sort_values("departure_date").tail(MAX_TRAIN_SAMPLE)
    if len(val_df) > MAX_VAL_SAMPLE:
        val_df = val_df.sample(n=MAX_VAL_SAMPLE, random_state=42)
    if len(test_df) > MAX_TEST_SAMPLE:
        test_df = test_df.sample(n=MAX_TEST_SAMPLE, random_state=42)

    print(
        f"      Train: {len(train_df):,} (of {full_train_rows:,}) | "
        f"Val (2023): {len(val_df):,} (of {full_val_rows:,}) | "
        f"Test (2024): {len(test_df):,} (of {full_test_rows:,})"
    )

    # Fit imputation defaults & zone lookups STRICTLY on training data only
    defaults = compute_training_defaults(train_df)
    zone_lookup = compute_zone_lookup(train_df)

    X_train = preprocess_dataframe(train_df, defaults)
    y_train = train_df[TARGET_COLUMN].astype(int).to_numpy()
    X_val = preprocess_dataframe(val_df, defaults)
    y_val = val_df[TARGET_COLUMN].astype(int).to_numpy()
    X_test = preprocess_dataframe(test_df, defaults)
    y_test = test_df[TARGET_COLUMN].astype(int).to_numpy()

    cat_indices = [X_train.columns.get_loc(c) for c in CATEGORICAL_FEATURES]

    # Phase 3: Train CatBoostClassifier ONLY
    print("[3/6] Training CatBoostClassifier (early stopping on 2023 validation split)...")
    train_pool = Pool(X_train, y_train, cat_features=cat_indices)
    val_pool = Pool(X_val, y_val, cat_features=cat_indices)
    test_pool = Pool(X_test, y_test, cat_features=cat_indices)

    model = CatBoostClassifier(
        iterations=450,
        learning_rate=0.06,
        depth=6,
        loss_function="Logloss",
        eval_metric="AUC",
        auto_class_weights="Balanced",
        random_seed=42,
        early_stopping_rounds=45,
        verbose=50,
    )
    model.fit(train_pool, eval_set=val_pool, use_best_model=True)

    # Evaluate on BOTH validation (2023) and held-out test (2024)
    print("[4/6] Evaluating on chronological validation (2023) and test (2024) splits...")

    def evaluate(pool: Pool, y_true: np.ndarray) -> dict:
        probs = model.predict_proba(pool)[:, 1]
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

    val_metrics = evaluate(val_pool, y_val)
    test_metrics = evaluate(test_pool, y_test)
    print("      VAL  (2023):", val_metrics)
    print("      TEST (2024):", test_metrics)

    # Phase 4: Save CatBoost model + metadata JSON
    print(f"[5/6] Saving model to {MODEL_FILE_PATH}...")
    model.save_model(str(MODEL_FILE_PATH))

    # Feature importances (model native gain — NOT SHAP)
    importances = model.get_feature_importance(val_pool)
    imp_pairs = sorted(
        zip(FEATURE_COLUMNS, [float(x) for x in importances]),
        key=lambda x: x[1],
        reverse=True,
    )
    total_imp = sum(v for _, v in imp_pairs) or 1.0
    norm_importances = [
        {"feature": f, "importance": round(v / total_imp, 4)}
        for f, v in imp_pairs[:12]
    ]

    trained_at = datetime.now(timezone.utc).isoformat()
    metadata = {
        "model_name": "CatBoostClassifier",
        "version": "1.0",
        "task": "classification",
        "target_column": TARGET_COLUMN,
        "trained_at": trained_at,
        "best_iteration": int(model.get_best_iteration()),
        "dataset": {
            "source_file": train_path.name,
            "total_csv_rows": total_rows,
            "train_rows_used": len(train_df),
            "val_rows_used": len(val_df),
            "test_rows_used": len(test_df),
            "split_strategy": "Chronological (Train: 2018–2022, Val: 2023, Test: 2024)",
            "class_balance_full_csv": class_counts,
        },
        "hyperparameters": {
            "iterations": 450,
            "learning_rate": 0.06,
            "depth": 6,
            "loss_function": "Logloss",
            "eval_metric": "AUC",
            "auto_class_weights": "Balanced",
            "early_stopping_rounds": 45,
        },
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "excluded_columns": EXCLUDED_COLUMNS,
        "training_feature_defaults": defaults,
        "zone_lookup": zone_lookup,
        "validation_metrics": val_metrics,
        "test_metrics": test_metrics,
        "feature_importance_gain": norm_importances,
        "is_calibrated": False,
        "notes": (
            "First real RailAI 2.0 ML model (CatBoostClassifier ONLY). "
            "No XGBoost, LightGBM, regression, SHAP, or probability calibration implemented in this phase."
        ),
    }
    save_model_metadata(metadata, METADATA_FILE_PATH)

    # Write training report markdown
    report_md = f"""# RailAI 2.0 — CatBoost Classifier Training Report

**Trained At:** {trained_at}  
**Model:** `CatBoostClassifier` v1.0  
**Best Iteration:** {int(model.get_best_iteration())}  
**Model Artifact:** `backend/trained_models/catboost_delay_classifier.cbm`  
**Metadata Artifact:** `backend/trained_models/model_metadata.json`

## Split Strategy
- **Chronological Split:** Train (`2018–2022`), Validation (`2023`), Test (`2024`)
- **Train Rows Used:** {len(train_df):,} (of {full_train_rows:,})
- **Validation Rows Used:** {len(val_df):,} (of {full_val_rows:,})
- **Test Rows Used:** {len(test_df):,} (of {full_test_rows:,})

## Real Evaluation Metrics

| Metric | Validation (2023) | Held-Out Test (2024) |
|---|---|---|
| **Accuracy** | {val_metrics['accuracy']:.4f} | {test_metrics['accuracy']:.4f} |
| **Precision** | {val_metrics['precision']:.4f} | {test_metrics['precision']:.4f} |
| **Recall** | {val_metrics['recall']:.4f} | {test_metrics['recall']:.4f} |
| **F1 Score** | {val_metrics['f1_score']:.4f} | {test_metrics['f1_score']:.4f} |
| **ROC-AUC** | {val_metrics['roc_auc']:.4f} | {test_metrics['roc_auc']:.4f} |

### Confusion Matrix (Held-Out Test 2024)
- **True Negative (On Time):** {test_metrics['confusion_matrix']['true_negative']:,}
- **False Positive:** {test_metrics['confusion_matrix']['false_positive']:,}
- **False Negative:** {test_metrics['confusion_matrix']['false_negative']:,}
- **True Positive (Delayed):** {test_metrics['confusion_matrix']['true_positive']:,}

## Top Model Feature Importances (CatBoost PredictionValuesChange — NOT SHAP)
""" + "\n".join(f"- `{item['feature']}`: {item['importance']:.4f}" for item in norm_importances) + """

## Strict Scope Compliance
- Only `CatBoostClassifier` was trained (no XGBoost, LightGBM, regression, neural networks, or SHAP).
- Imputation defaults and zone medians were computed strictly on the training split only.
- Probabilities returned at inference time are **raw uncalibrated model probabilities**.
"""
    (REPORTS_DIR / "catboost_training_report.md").write_text(report_md, encoding="utf-8")

    # Verify reload from disk
    print("[6/6] Verifying model reload from disk...")
    verify_model = CatBoostClassifier()
    verify_model.load_model(str(MODEL_FILE_PATH))
    sample_prob = float(verify_model.predict_proba(X_test.iloc[:1])[0][1])
    print(f"      Reload OK! Sample test-row predicted delayed prob: {sample_prob:.4f}")
    print("DONE.")


if __name__ == "__main__":
    main()
