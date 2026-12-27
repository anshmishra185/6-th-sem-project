export type DataSourceMode = 'live' | 'demo';

export type PredictionOutcome = 'Delayed' | 'On Time';

export type RiskLevel = 'Low' | 'Medium' | 'High';

export type DelayCategory = 'On Time (0–15 min)' | 'Minor (16–45 min)' | 'Moderate (46–90 min)' | 'Severe (>90 min)';

export interface HealthResponse {
  status: 'ok' | 'degraded' | 'unavailable';
  version?: string;
  database_connected?: boolean;
  models_loaded?: {
    classification?: boolean;
    regression?: boolean;
    propagation?: boolean;
  };
  timestamp: string;
}

export interface ClassificationRequest {
  departure_date: string;
  train_number: string;
  origin_station: string;
  destination_station: string;
  departure_hour: number;
  distance_km?: number;
  scheduled_stops?: number;
  day_of_week: string;
  month: number;
  zone?: string;
  incoming_rake_status: 'On Time' | 'Delayed (<30m)' | 'Delayed (30-60m)' | 'Delayed (>60m)' | 'Unknown';
  incoming_rake_delay_min?: number;
  season?: 'Winter' | 'Summer' | 'Monsoon' | 'Post-Monsoon';
}

export interface ContributingFeature {
  feature: string;
  impact: number; // positive increases delay risk, negative decreases
  direction: 'increases_risk' | 'reduces_risk';
  value?: string;
}

export interface ClassificationResponse {
  prediction_id: string;
  train_number: string;
  prediction: PredictionOutcome;
  delay_probability: number; // 0..100
  confidence_level: 'High' | 'Moderate' | 'Low';
  confidence_note: string;
  is_calibrated_probability: boolean;
  model_version: string;
  timestamp: string;
  contributing_features?: ContributingFeature[];
  source: DataSourceMode;
}

export interface DurationResponse {
  prediction_id: string;
  train_number: string;
  predicted_delay_minutes: number;
  lower_bound_minutes?: number;
  upper_bound_minutes?: number;
  status: 'On Time Expected' | 'Minor Delay' | 'Moderate Delay' | 'Severe Delay';
  model_version: string;
  timestamp: string;
  source: DataSourceMode;
}

export interface PropagationRiskResponse {
  prediction_id: string;
  train_number: string;
  risk_level: RiskLevel;
  risk_score: number; // 0..100
  incoming_rake_status: string;
  incoming_rake_delay_min: number;
  downstream_impact_summary: string;
  experimental: boolean;
  indicators: {
    name: string;
    value: string;
    weight: string;
    status: RiskLevel;
  }[];
  caveat: string;
  timestamp: string;
  source: DataSourceMode;
}

export interface TrainRecord {
  train_number: string;
  train_name: string;
  source_station: string;
  source_code: string;
  destination_station: string;
  destination_code: string;
  zone: string;
  journey_date: string;
  distance_km: number;
  avg_historical_delay_min: number;
  on_time_rate_pct: number;
  delay_category: DelayCategory;
  journeys_analysed: number;
}

export interface PredictionHistoryRecord {
  prediction_id: string;
  train_number: string;
  train_name?: string;
  origin: string;
  destination: string;
  prediction: PredictionOutcome;
  delay_probability: number;
  estimated_delay_min: number;
  incoming_rake_status?: string;
  created_at: string;
  source: DataSourceMode;
}

export interface MonthlyTrendPoint {
  month: string;
  avgDelayMin: number;
  onTimePct: number;
  delayedCount: number;
  onTimeCount: number;
}

export interface ZoneDelayPoint {
  zone: string;
  zoneName: string;
  avgDelayMin: number;
  onTimePct: number;
  journeys: number;
}

export interface DelayDistributionPoint {
  bucket: string;
  count: number;
  percentage: number;
}

export interface DepartureHourPoint {
  window: string;
  avgDelayMin: number;
  delayRatePct: number;
}

export interface PredictionActivityPoint {
  day: string;
  predictions: number;
  delayed: number;
}

export interface HeatmapPoint {
  day: string;
  Morning: number;
  Afternoon: number;
  Evening: number;
  Night: number;
}

export interface AnalyticsResponse {
  summary: {
    total_historical_journeys: number;
    predicted_delayed_journeys: number;
    predicted_on_time_journeys: number;
    avg_predicted_delay_min: number;
    model_roc_auc: number | null;
    total_predictions_generated: number;
    historical_on_time_pct: number;
    date_range?: {
      min_date: string | null;
      max_date: string | null;
    };
    applied_filter?: {
      start_date: string | null;
      end_date: string | null;
    };
  };
  delay_distribution: DelayDistributionPoint[];
  monthly_trends: MonthlyTrendPoint[];
  zone_analysis: ZoneDelayPoint[];
  departure_time_pattern: DepartureHourPoint[];
  prediction_activity: PredictionActivityPoint[];
  delay_by_category: { category: string; avgDelayMin: number; count: number }[];
  incoming_rake_analysis: {
    status: string;
    avgSubsequentDelayMin: number;
    delayedPct: number;
    sampleCount: number;
  }[];
  feature_importance: { feature: string; importance: number; description: string }[];
  heatmap: HeatmapPoint[];
  source: DataSourceMode;
  data_note: string;
}

export interface ConfusionMatrix {
  true_positive: number;
  false_positive: number;
  false_negative: number;
  true_negative: number;
}

export interface ModelMetricsResponse {
  available: boolean;
  classification: {
    model_name: string;
    version: string;
    last_trained: string | null;
    dataset_rows: number | null;
    accuracy: number | null;
    precision: number | null;
    recall: number | null;
    f1_score: number | null;
    roc_auc: number | null;
    confusion_matrix: ConfusionMatrix | null;
  };
  regression: {
    model_name: string;
    version: string;
    last_trained: string | null;
    dataset_rows: number | null;
    mae: number | null;
    rmse: number | null;
    r2_score: number | null;
  };
  comparison: {
    model: string;
    rocAuc: number | null;
    f1: number | null;
    accuracy: number | null;
  }[];
  feature_importance: { feature: string; importance: number }[];
  training_notes: string;
  source: DataSourceMode;
}

// =========================================================================
// RailAI 2.0 — Seven Differentiating Capabilities Types
// =========================================================================

export type AppOperationMode = 'demo' | 'model' | 'live';

export interface ShapFeatureContribution {
  feature: string;
  display_value: string;
  shap_value: number; // positive increases delay risk, negative decreases
  direction: 'increases_risk' | 'reduces_risk';
  base_note?: string;
}

export interface GlobalFeatureImportance {
  feature: string;
  mean_abs_shap: number;
  positive_share_pct: number;
  description: string;
}

export interface ExplainabilityPredictionResponse {
  prediction_id: string;
  train_number: string;
  train_name?: string;
  route: string;
  predicted_outcome: PredictionOutcome;
  delay_probability: number;
  base_value: number; // expected log-odds / baseline probability %
  model_name: string;
  model_version: string;
  explainer_method: string;
  contributions: ShapFeatureContribution[];
  summary_text: string;
  caveat: string;
  timestamp: string;
  source: DataSourceMode;
}

export interface GlobalExplainabilityResponse {
  available: boolean;
  model_name: string;
  model_version: string;
  explainer_method: string;
  features: GlobalFeatureImportance[];
  beeswarm_samples: {
    feature: string;
    feature_index: number;
    shap_value: number;
    feature_value_norm: number; // 0 (low) .. 1 (high)
  }[];
  note: string;
  source: DataSourceMode;
}

export interface MultiModelEntry {
  id: string;
  model_name: string;
  family: 'CatBoost' | 'XGBoost' | 'LightGBM' | 'Baseline';
  task: 'classification' | 'regression';
  version: string;
  status: 'Active' | 'Candidate' | 'Archived' | 'Awaiting Training';
  trained_at: string | null;
  data_split: string;
  evaluation_method: string;
  // Classification metrics (null until backend supplies real scores)
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1_score: number | null;
  roc_auc: number | null;
  brier_score?: number | null;
  // Regression metrics (null until backend supplies real scores)
  mae: number | null;
  rmse: number | null;
  r2_score: number | null;
}

export interface RocCurvePoint {
  fpr: number;
  catboost: number | null;
  xgboost: number | null;
  lightgbm: number | null;
  random: number;
}

export interface MultiModelComparisonResponse {
  available: boolean;
  best_classification_model: string | null;
  best_regression_model: string | null;
  selection_criterion: string;
  models: MultiModelEntry[];
  roc_curves: RocCurvePoint[];
  evaluation_note: string;
  source: DataSourceMode;
}

export interface ReliabilityEstimateResponse {
  prediction_id: string;
  train_number: string;
  predicted_delay_minutes: number;
  lower_bound_minutes: number;
  upper_bound_minutes: number;
  target_coverage_pct: number; // e.g. 90
  interval_width_minutes: number;
  method: string;
  calibration_set_size: number | null;
  model_version: string;
  predicted_probability: number | null;
  is_calibrated_probability: boolean;
  note: string;
  source: DataSourceMode;
}

export interface CalibrationBin {
  predicted_prob: number;
  observed_freq: number | null;
  count: number;
}

export interface ReliabilityMetricsResponse {
  available: boolean;
  brier_score: number | null;
  expected_calibration_error: number | null;
  empirical_coverage_pct: number | null;
  target_coverage_pct: number;
  mean_interval_width_min: number | null;
  calibration_samples: number | null;
  method: string;
  bins: CalibrationBin[];
  note: string;
  source: DataSourceMode;
}

export interface PropagationNode {
  id: string;
  label: string;
  sublabel: string;
  type: 'train' | 'station';
  risk: RiskLevel;
  delay_min: number | null;
  zone?: string;
  x: number;
  y: number;
  summary: string;
}

export interface PropagationEdge {
  id: string;
  source: string;
  target: string;
  relationship: 'shared_rake' | 'consecutive_event' | 'operational_link';
  risk: RiskLevel;
  label: string;
  verified: boolean;
}

export interface PropagationNetworkResponse {
  available: boolean;
  experimental: boolean;
  nodes: PropagationNode[];
  edges: PropagationEdge[];
  caveat: string;
  source: DataSourceMode;
}

export interface CompletePredictionResponse {
  prediction_id: string;
  train_number: string;
  classification: ClassificationResponse;
  duration: DurationResponse | null;
  reliability_note: string;
  timestamp: string;
  source: DataSourceMode;
}

export interface MonitoringOverviewResponse {
  available: boolean;
  active_versions: {
    task: 'Classification' | 'Regression' | 'Propagation';
    model_name: string;
    version: string;
    last_trained: string | null;
    validation_summary: string;
    status: 'Online' | 'Awaiting Backend' | 'Experimental';
  }[];
  prediction_volume: { day: string; count: number }[];
  data_quality_checks: {
    check: string;
    status: 'Passed' | 'Pending Data' | 'Warning';
    detail: string;
  }[];
  drift_status: {
    available: boolean;
    psi_score: number | null;
    summary: string;
  };
  retraining_history: {
    version: string;
    date: string;
    trigger: string;
    outcome: string;
  }[];
  note: string;
  source: DataSourceMode;
}
