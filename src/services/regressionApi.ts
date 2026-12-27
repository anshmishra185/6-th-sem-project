import { apiClient } from './api';
import type { ClassificationRequest } from '../types';

export type RegressionModelKey = 'catboost' | 'xgboost' | 'lightgbm' | 'best';

export interface RegressionScatterPoint {
  actual: number;
  predicted: number;
  residual: number;
}

export interface ResidualHistogramBin {
  bin: string;
  count: number;
  pct: number;
}

export interface RegressionDiagnostics {
  actual_vs_predicted_sample: RegressionScatterPoint[];
  residual_histogram: ResidualHistogramBin[];
  residual_stats: {
    mean: number;
    std: number;
    median: number;
    p05: number;
    p95: number;
  };
  error_buckets: Array<{ bucket: string; pct: number }>;
}

export interface RegressionModelEntry {
  model_key: 'catboost' | 'xgboost' | 'lightgbm';
  registry_key: string;
  display_name: string;
  model_name: string;
  version: string;
  task: 'regression';
  unit: 'minutes';
  loaded: boolean;
  status: string;
  validation_status: string;
  trained_at: string | null;
  trained_at_ist: string | null;
  training_time_seconds: number | null;
  best_iteration: number | null;
  batch_inference_ms_214k: number | null;
  data_split: string | null;
  test_rows: number | null;
  train_rows: number | null;
  val_rows: number | null;
  mae: number | null;
  rmse: number | null;
  r2: number | null;
  median_ae: number | null;
  within_15m_pct: number | null;
  within_30m_pct: number | null;
  within_60m_pct: number | null;
  over_60m_pct: number | null;
  train_metrics: { mae?: number; rmse?: number; r2?: number } | null;
  validation_metrics: { mae?: number; rmse?: number; r2?: number } | null;
  diagnostics: RegressionDiagnostics | null;
  feature_importance: Array<{ feature: string; importance: number }> | null;
  feature_count: number;
  target_column: string;
  error: string | null;
}

export interface RegressionComparisonResponse {
  available: boolean;
  task: 'regression';
  unit: string;
  test_split: string;
  models: RegressionModelEntry[];
  metric_leaders: Record<string, string>;
  best_model_key: string | null;
  best_selection_reason: string | null;
  supported_criteria: Record<string, string>;
  metric_explanations: Record<string, string>;
  timestamp?: string;
  timestamp_ist?: string;
  message?: string;
}

export interface RegressionPredictResponse {
  success: boolean;
  status: string;
  prediction_id: string;
  train_number: string;
  model_key: string;
  model: string;
  model_name: string;
  model_version: string;
  model_status: string;
  prediction_type: 'regression';
  predicted_delay_minutes: number;
  unit: 'minutes';
  status_label: string;
  reference_spread_note: string | null;
  lower_bound_minutes: number | null;
  upper_bound_minutes: number | null;
  inference_time_ms: number;
  imputed_feature_count: number;
  features_used_count: number;
  timestamp: string;
  timestamp_ist: string;
  timezone: string;
  requested_model?: string;
  best_selection_reason?: string;
  selection_criterion?: string;
  source: 'trained_model';
}

export async function fetchRegressionComparison(): Promise<RegressionComparisonResponse> {
  const { data } = await apiClient.get<RegressionComparisonResponse>(
    '/api/regression/models/comparison'
  );
  return data;
}

export async function fetchRegressionModels() {
  const { data } = await apiClient.get('/api/regression/models');
  return data;
}

export async function fetchRegressionHealth() {
  const { data } = await apiClient.get('/api/regression/health');
  return data;
}

export async function predictRegressionUnified(
  payload: ClassificationRequest,
  model: RegressionModelKey = 'best'
): Promise<RegressionPredictResponse> {
  const endpoint =
    model === 'catboost'
      ? '/api/regression/catboost/predict'
      : model === 'xgboost'
        ? '/api/regression/xgboost/predict'
        : model === 'lightgbm'
          ? '/api/regression/lightgbm/predict'
          : '/api/regression/predict';
  const body = model === 'best' ? { model: 'best', criterion: 'balanced', ...payload } : payload;
  const { data } = await apiClient.post<RegressionPredictResponse>(endpoint, body);
  return data;
}

export async function downloadRegressionAnalysisPdf(): Promise<string> {
  const filename = 'RailAI_Regression_Analysis_Report.pdf';
  const res = await apiClient.post<Blob>(
    '/api/regression/report/generate',
    {},
    { responseType: 'blob', timeout: 60000 }
  );

  // Guard against JSON error payloads returned inside blob responses
  const contentType = String(res.headers['content-type'] || '');
  if (contentType.includes('application/json')) {
    const text = await res.data.text();
    let msg = 'Failed to generate regression PDF report.';
    try {
      const parsed = JSON.parse(text);
      msg = parsed.message || parsed.detail || msg;
    } catch {
      /* keep default message */
    }
    throw new Error(msg);
  }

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
