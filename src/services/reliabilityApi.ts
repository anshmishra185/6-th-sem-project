import { apiClient, API_BASE_URL } from './api';
import type { ClassificationRequest } from '../types';

export type RelModelKey = 'catboost' | 'xgboost' | 'lightgbm';

export interface RelClfMetrics {
  brier_score: number;
  log_loss: number;
  ece: number;
  mce: number;
  roc_auc: number;
  precision: number;
  recall: number;
  f1_score: number;
  reliability_bins: Array<{
    bin: string;
    predicted_prob: number;
    observed_freq: number | null;
    count: number;
    gap: number | null;
  }>;
  prob_histogram: Array<{ bin: string; count: number; pct: number }>;
}

export interface RelClfModel {
  model_key: RelModelKey;
  display_name: string;
  version: string;
  calibration_status: string;
  selected_method: string;
  calibration_rows: number;
  test_rows: number;
  test_positive_rate_pct: number;
  ece_bins: number;
  raw_metrics: RelClfMetrics;
  calibrated_metrics: RelClfMetrics;
  fitted_at_ist: string;
}

export interface RelRegCoverageEval {
  target_coverage_pct: number;
  q_hat_minutes: number;
  empirical_coverage_pct: number;
  mean_interval_width_min: number;
  median_interval_width_min: number;
  group_coverage_by_rake: { on_time_incoming_rake: number; late_incoming_rake: number };
}

export interface RelRegModel {
  model_key: RelModelKey;
  display_name: string;
  version: string;
  uncertainty_status: string;
  method: string;
  calibration_rows: number;
  test_rows: number;
  mae: number;
  rmse: number;
  r2: number;
  quantiles_minutes: Record<string, number>;
  coverage_evaluation: Record<string, RelRegCoverageEval>;
  interval_sample_90: Array<{
    idx: number;
    actual: number;
    predicted: number;
    lower90: number;
    upper90: number;
    covered: boolean;
  }>;
  assumptions: string;
  fitted_at_ist: string;
}

export interface RelSummaryResponse {
  status: {
    status: string;
    ready_count: number;
    total_models: number;
    classification_calibrated_count: number;
    regression_conformal_count: number;
  };
  classification: { available: boolean; models: RelClfModel[]; metric_leaders?: Record<string, string> };
  regression: { available: boolean; models: RelRegModel[]; metric_leaders?: Record<string, string> };
}

export interface CalibratedPredResult {
  model: string;
  model_version: string;
  raw_probability_pct: number;
  calibrated_probability_pct: number | null;
  calibration_method: string | null;
  calibration_status: string;
  reliability_label: string;
  prediction: 'Delayed' | 'On Time';
  disclaimer: string;
  timestamp_ist: string;
}

export interface ConformalPredResult {
  model: string;
  model_version: string;
  predicted_delay_minutes: number;
  prediction_interval: {
    lower: number;
    upper: number;
    width: number;
    q_hat_minutes: number;
    coverage_level: number;
    empirical_coverage_2024_pct: number | null;
  } | null;
  uncertainty_status: string;
  reliability_label: string;
  disclaimer: string;
  timestamp_ist: string;
}

export async function fetchReliabilitySummary(): Promise<RelSummaryResponse> {
  const { data } = await apiClient.get<RelSummaryResponse>('/api/reliability/summary');
  return data;
}

export async function predictCalibratedClassification(
  model: RelModelKey,
  payload: ClassificationRequest
): Promise<CalibratedPredResult> {
  const { data } = await apiClient.post<CalibratedPredResult>(
    '/api/reliability/classification/predict',
    { model, ...payload }
  );
  return data;
}

export async function predictConformalRegression(
  model: RelModelKey,
  coverageLevel: 0.8 | 0.9 | 0.95,
  payload: ClassificationRequest
): Promise<ConformalPredResult> {
  const { data } = await apiClient.post<ConformalPredResult>(
    '/api/reliability/regression/predict',
    { model, coverage_level: coverageLevel, ...payload }
  );
  return data;
}

export function getReliabilityPlotUrl(filename: string): string {
  return `${API_BASE_URL}/api/reliability/plots/${filename}`;
}

export async function downloadReliabilityPdf(): Promise<string> {
  const filename = 'RailAI_Prediction_Reliability_Report.pdf';
  const res = await apiClient.post<Blob>(
    '/api/reliability/report/generate',
    {},
    { responseType: 'blob', timeout: 60000 }
  );
  const blob = new Blob([res.data], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
