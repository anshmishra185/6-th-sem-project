# RailAI 2.0 — XGBoost Classifier Training Report

**Trained At:** 2026-12-24T16:26:30.196554+00:00  
**Training Time:** 19.17s | **Best Iteration:** 385  
**Model Artifact:** `backend/trained_models/xgboost_delay_classifier.json`  
**Encoder Artifact:** `backend/trained_models/xgboost_encoder.joblib`  
**Metadata Artifact:** `backend/trained_models/xgboost_metadata.json`

## Side-by-Side Comparison (Exact Same Full Held-Out 2024 Test Set — 214,247 rows)

| Model | Accuracy | Precision | Recall | F1-score | ROC-AUC | Batch Inference (214,247 rows) |
|---|---:|---:|---:|---:|---:|---:|
| **CatBoostClassifier v1.0** | 0.8378 | 0.9351 | 0.8321 | 0.8806 | 0.9233 | 328.4 ms |
| **XGBoostClassifier v1.0** | 0.8392 | 0.9329 | 0.8366 | 0.8821 | 0.9224 | 250.6 ms |


## Classification Report (XGBoost — Held-Out 2024)
```text
              precision    recall  f1-score   support

 On Time (0)     0.6691    0.8459    0.7472     60182
 Delayed (1)     0.9329    0.8366    0.8821    154065

    accuracy                         0.8392    214247
   macro avg     0.8010    0.8412    0.8146    214247
weighted avg     0.8588    0.8392    0.8442    214247

```

## Overfitting Check (Train 2022 Sample vs Held-Out 2024 Full)
- ROC-AUC gap: `0.0109`
- Accuracy gap: `0.0118`

## Top 10 Feature Importances (Gain)
- `late_incoming_rake`: 0.1472
- `is_monsoon_season`: 0.1254
- `season_severity_score`: 0.1149
- `season`: 0.0998
- `route_historical_ontime_pct`: 0.0911
- `is_fog_risk`: 0.0469
- `track_doubled`: 0.0453
- `zone_congestion_index`: 0.0323
- `is_electrified`: 0.0248
- `traction_type`: 0.0237
- `train_type`: 0.0223
- `has_lhb_coaches`: 0.0222
