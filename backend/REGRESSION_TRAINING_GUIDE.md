# RailAI 2.0 — Delay Duration Regression Training Guide

This guide explains how to retrain, evaluate, and reload the three independent delay-duration regression models (**CatBoostRegressor**, **XGBoostRegressor**, **LightGBMRegressor**) without modifying the existing classification models.

## 1. Prerequisites
- Python 3.11+ with dependencies installed (`backend/requirements.txt`: `catboost`, `xgboost`, `lightgbm`, `scikit-learn`, `pandas`, `numpy`, `joblib`).
- Dataset present at `DATASET_DIR` (configured in `backend/.env`), containing `ir_train.csv` with the validated numerical column `delay_minutes` (`int`, unit: minutes, no nulls, no negative values).

## 2. Safety & Leakage Guarantees
- Strictly excluded columns: `journey_id`, `departure_date`, `primary_delay_cause`, `is_delayed` (target-derived!), and `delay_minutes` (target).
- Only the 40 pre-departure features are used (`8` categorical + `32` numerical/binary).
- Chronological split:
  - **Train:** `2018–2022` (most recent `250,000` rows)
  - **Validation:** `2023` (`60,000` rows for early stopping)
  - **Held-Out Test:** `2024` (all `214,247` rows — identical across all 3 models)
- All imputation defaults, zone lookup medians, `OrdinalEncoder` (XGBoost), and categorical levels (LightGBM) are fitted **on Train only**.
- Existing classification files (`catboost_delay_classifier.cbm`, `xgboost_delay_classifier.json`, `lightgbm_delay_classifier.txt`) are **never modified or overwritten**.

## 3. Running Training
```powershell
cd backend
python scripts/train_regressors.py
```

## 4. Saved Artifacts (`backend/trained_models/`)
| Model | Artifact(s) | Metadata & Schema |
| --- | --- | --- |
| CatBoost Regressor | `catboost_regressor.cbm` | `catboost_regression_metadata.json`, `catboost_regression_feature_schema.json` |
| XGBoost Regressor | `xgboost_regressor.json`, `xgboost_regression_encoder.joblib` | `xgboost_regression_metadata.json`, `xgboost_regression_feature_schema.json` |
| LightGBM Regressor | `lightgbm_regressor.txt` | `lightgbm_regression_metadata.json`, `lightgbm_regression_feature_schema.json` |

## 5. Applying Migrations & Reloading in FastAPI
```powershell
cd backend
python -m alembic upgrade head
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
On startup, FastAPI automatically loads all three regressors and syncs their metadata (MAE, RMSE, R², Median AE, latency) into `model_registry` (`task='regression'`).

## 6. Running Automated Tests
```powershell
cd backend
python -m pytest -v
```
