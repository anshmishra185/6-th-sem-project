# RailAI 2.0 — Phase 4 Prediction Reliability & Uncertainty Initial Audit

**Date:** 25-12-2026

## 1. Existing Models Audited (6 Total — ALL UNTOUCHED)
- **Classification (raw uncalibrated probabilities):** `CatBoostClassifier v1.0`, `XGBoostClassifier v1.0`, `LightGBMClassifier v1.0` (`is_calibrated: false`).
- **Regression (point estimates in minutes; indicative `±1 RMSE` only):** `CatBoostRegressor v1.0`, `XGBoostRegressor v1.0`, `LightGBMRegressor v1.0`.

## 2. Verified Non-Overlapping Chronological Splits
- `2018–2022` (tail `250,000` rows): Base model training.
- `2023-09-20` – `2023-12-31` (`60,000` rows): Base model early stopping.
- **`2023-01-01` – `2023-09-19` (`155,538` strictly unseen rows):** Calibration source for Phase 4 (`n = 60,000` rows used):
  - Classification: `40,000` fit Platt vs Isotonic / `20,000` select best calibrator per model.
  - Regression: `60,000` unseen residuals for finite-sample **Split Conformal Prediction** quantiles (`80%`, `90%`, `95%`).
- **`2024-01-01` – `2024-12-31` (full `214,247` rows, `71.91%` delayed):** Final untouched held-out test set for honest evaluation.

## 3. Existing Code Reused
- Existing model loaders (`model_loader.py`, `xgboost/model_loader.py`, `lightgbm/model_loader.py`, `regression/model_loader.py`).
- Existing `preprocess_dataframe` & `map_frontend_form_to_features`.
- Existing ReportLab/Matplotlib PDF architecture & React `ReliabilityCentre.tsx` route (`/reliability`).
