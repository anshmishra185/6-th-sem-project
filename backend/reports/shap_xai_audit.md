# RailAI 2.0 — Phase 3 SHAP / Explainable AI Initial Audit

**Date:** 25-12-2026

## 1. Audited Trained Models (6 Total)

| Model Key | Task | Artifact | Version | Feature Count | Categorical Handling |
| --- | --- | --- | --- | ---: | --- |
| `catboost` | Classification (`is_delayed`) | `catboost_delay_classifier.cbm` | `1.0` | 40 (8 cat, 32 num) | Native `Pool(cat_features=...)` |
| `xgboost` | Classification (`is_delayed`) | `xgboost_delay_classifier.json` + `xgboost_encoder.joblib` | `1.0` | 40 (8 cat, 32 num) | Saved `OrdinalEncoder` + `float32` |
| `lightgbm` | Classification (`is_delayed`) | `lightgbm_delay_classifier.txt` | `1.0` | 40 (8 cat, 32 num) | Saved `category_levels` (`pd.Categorical`) + `float32` |
| `catboost` | Regression (`delay_minutes`) | `catboost_regressor.cbm` | `1.0` | 40 (8 cat, 32 num) | Native `Pool(cat_features=...)` |
| `xgboost` | Regression (`delay_minutes`) | `xgboost_regressor.json` + `xgboost_regression_encoder.joblib` | `1.0` | 40 (8 cat, 32 num) | Saved `OrdinalEncoder` + `float32` |
| `lightgbm` | Regression (`delay_minutes`) | `lightgbm_regressor.txt` | `1.0` | 40 (8 cat, 32 num) | Saved `category_levels` (`pd.Categorical`) + `float32` |

## 2. Schema & Output-Scale Observations
- All six models share the exact 40 ordered pre-departure feature columns (leakage columns `journey_id`, `departure_date`, `primary_delay_cause`, `is_delayed` [for regression], and `delay_minutes` strictly excluded).
- **Output scales MUST stay strictly separated:**
  - **Classification:** TreeExplainer explains **raw log-odds (margin)** for the `Delayed` class (`is_delayed = 1`) — `base_value + sum(shap) = margin`, and `sigmoid(margin) = predicted_probability`.
  - **Regression:** TreeExplainer explains **expected delay duration in minutes** — `base_value + sum(shap) = raw_predicted_minutes`.
- **Installed Library Versions:** `catboost 1.2.10`, `xgboost 3.5.0`, `lightgbm 4.7.0`, `numpy 2.5.3`, `pandas 3.1.2`, `scipy 1.18.1`. `shap` being installed in this phase.
- **Note on Existing Models:** Zero trained models will be modified, overwritten, or retrained.
