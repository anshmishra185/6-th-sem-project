# RailAI 2.0 — CatBoost Classifier Training Report

**Trained At:** 2026-12-24T15:23:20.925540+00:00  
**Model:** `CatBoostClassifier` v1.0  
**Best Iteration:** 448  
**Model Artifact:** `backend/trained_models/catboost_delay_classifier.cbm`  
**Metadata Artifact:** `backend/trained_models/model_metadata.json`

## Split Strategy
- **Chronological Split:** Train (`2018–2022`), Validation (`2023`), Test (`2024`)
- **Train Rows Used:** 250,000 (of 1,070,215)
- **Validation Rows Used:** 60,000 (of 215,538)
- **Test Rows Used:** 60,000 (of 214,247)

## Real Evaluation Metrics

| Metric | Validation (2023) | Held-Out Test (2024) |
|---|---|---|
| **Accuracy** | 0.8379 | 0.8368 |
| **Precision** | 0.9349 | 0.9348 |
| **Recall** | 0.8321 | 0.8310 |
| **F1 Score** | 0.8805 | 0.8798 |
| **ROC-AUC** | 0.9235 | 0.9224 |

### Confusion Matrix (Held-Out Test 2024)
- **True Negative (On Time):** 14,348
- **False Positive:** 2,502
- **False Negative:** 7,292
- **True Positive (Delayed):** 35,858

## Top Model Feature Importances (CatBoost PredictionValuesChange — NOT SHAP)
- `late_incoming_rake`: 0.2364
- `route_historical_ontime_pct`: 0.1504
- `train_type`: 0.0987
- `track_doubled`: 0.0938
- `season`: 0.0928
- `season_severity_score`: 0.0713
- `loco_age_years`: 0.0373
- `zone`: 0.0269
- `traction_type`: 0.0180
- `fog_risk_score`: 0.0171
- `coach_age_years`: 0.0168
- `zone_congestion_index`: 0.0157

## Strict Scope Compliance
- Only `CatBoostClassifier` was trained (no XGBoost, LightGBM, regression, neural networks, or SHAP).
- Imputation defaults and zone medians were computed strictly on the training split only.
- Probabilities returned at inference time are **raw uncalibrated model probabilities**.
