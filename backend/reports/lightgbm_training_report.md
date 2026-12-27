# RailAI 2.0 — LightGBM Classifier Training Report

**Trained At:** 2026-12-25T14:22:35.805230+00:00  
**Training Time:** 11.79s | **Best Iteration:** 140  
**Model Artifact:** `backend/trained_models/lightgbm_delay_classifier.txt`  
**Metadata Artifact:** `backend/trained_models/lightgbm_metadata.json`

## 3-Model Comparison (Exact Same Full Held-Out 2024 Test Set — 214,247 rows)

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (214,247 rows) |
|---|---:|---:|---:|---:|---:|---:|
| **LightGBMClassifier v1.0** | 0.8365 | 0.9307 | 0.8348 | 0.8801 | 0.9190 | 1086.2 ms |
| **CatBoostClassifier v1.0** | 0.8378 | 0.9351 | 0.8321 | 0.8806 | 0.9233 | 401.7 ms |
| **XGBoostClassifier v1.0** | 0.8392 | 0.9329 | 0.8366 | 0.8821 | 0.9224 | 299.3 ms |

## Classification Report (LightGBM — Held-Out 2024)
```text
              precision    recall  f1-score   support

 On Time (0)     0.6653    0.8409    0.7429     60182
 Delayed (1)     0.9307    0.8348    0.8801    154065

    accuracy                         0.8365    214247
   macro avg     0.7980    0.8378    0.8115    214247
weighted avg     0.8562    0.8365    0.8416    214247

```

## Overfitting Check (Train 2022 Sample vs Held-Out 2024 Full)
- ROC-AUC gap: `0.0205`
- Accuracy gap: `0.0192`

## Top 12 Feature Importances (Gain)
- `route_historical_ontime_pct`: 0.2220
- `season_severity_score`: 0.1899
- `late_incoming_rake`: 0.1366
- `train_number`: 0.0938
- `train_type`: 0.0803
- `season`: 0.0545
- `track_doubled`: 0.0491
- `zone_congestion_index`: 0.0349
- `is_monsoon_season`: 0.0334
- `loco_age_years`: 0.0232
- `month`: 0.0112
- `traction_type`: 0.0097
