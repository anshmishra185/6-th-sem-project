import { apiClient, API_BASE_URL } from './api';
import type { ClassificationRequest } from '../types';

export type XaiTask = 'classification' | 'regression';
export type XaiModelKey = 'catboost' | 'xgboost' | 'lightgbm';

export interface XaiModelStatusEntry {
  task: XaiTask;
  model_key: XaiModelKey;
  model_name: string;
  version: string;
  model_loaded: boolean;
  global_cache_ready: boolean;
  sample_size: number | null;
  output_scale: string;
  explainer_method: string;
  plots_available: string[];
  computed_at_ist: string | null;
  error: string | null;
}

export interface XaiModelsStatusResponse {
  total_models: number;
  ready_count: number;
  models: XaiModelStatusEntry[];
  note: string;
}

export interface XaiFeatureImportanceItem {
  rank: number;
  feature: string;
  mean_abs_shap: number;
  mean_shap: number;
}

export interface XaiGlobalResponse {
  task: XaiTask;
  model_key: XaiModelKey;
  model_name: string;
  model_version: string;
  explainer_method: string;
  output_scale: string;
  unit: string;
  sample_size: number;
  sampling_method: string;
  mean_base_value: number;
  max_additivity_error: number;
  mean_additivity_error: number;
  additivity_verified: boolean;
  feature_importance: XaiFeatureImportanceItem[];
  plots_available: string[];
  computed_at_ist: string;
  disclaimer: string;
}

export interface XaiComparisonRow {
  feature: string;
  catboost: number;
  xgboost: number;
  lightgbm: number;
}

export interface XaiComparisonResponse {
  available: boolean;
  task: XaiTask;
  unit: string;
  rows: XaiComparisonRow[];
  sample_info: Record<string, { sample_size: number; model_version: string; output_scale: string }>;
  note: string;
}

export interface XaiLocalContribution {
  feature: string;
  value: string | number;
  shap_value: number;
  abs_shap: number;
  direction: 'increases_delay' | 'decreases_delay' | 'neutral';
}

export interface XaiLocalExplainResponse {
  success: boolean;
  task: XaiTask;
  model_key: XaiModelKey;
  model_name: string;
  model_version: string;
  explainer_method: string;
  train_number: string;
  base_value: number;
  shap_sum: number;
  raw_model_output: number;
  additivity_error: number;
  additivity_verified: boolean;
  output_scale: string;
  unit: string;
  predicted_class?: 'Delayed' | 'On Time';
  base_probability_pct?: number;
  final_probability_pct?: number;
  is_calibrated_probability?: boolean;
  predicted_delay_minutes?: number;
  baseline_delay_minutes?: number;
  summary: string;
  top_features: XaiLocalContribution[];
  positive_contributors: XaiLocalContribution[];
  negative_contributors: XaiLocalContribution[];
  imputed_feature_count: number;
  waterfall_plot_data_uri: string;
  contribution_bar_data_uri: string;
  disclaimer: string;
  timestamp: string;
  timestamp_ist: string;
}

export async function fetchXaiModelsStatus(): Promise<XaiModelsStatusResponse> {
  const { data } = await apiClient.get<XaiModelsStatusResponse>('/api/xai/models/status');
  return data;
}

export async function fetchXaiGlobal(
  task: XaiTask,
  modelKey: XaiModelKey
): Promise<XaiGlobalResponse> {
  const { data } = await apiClient.get<XaiGlobalResponse>(
    `/api/xai/${task}/${modelKey}/global`
  );
  return data;
}

export async function fetchXaiComparison(task: XaiTask): Promise<XaiComparisonResponse> {
  const { data } = await apiClient.get<XaiComparisonResponse>(
    `/api/xai/${task}/comparison`,
    { params: { top_n: 10 } }
  );
  return data;
}

export async function explainLocalPrediction(
  task: XaiTask,
  modelKey: XaiModelKey,
  payload: ClassificationRequest
): Promise<XaiLocalExplainResponse> {
  const { data } = await apiClient.post<XaiLocalExplainResponse>(
    `/api/xai/${task}/explain`,
    { model: modelKey, top_k: 12, ...payload },
    { timeout: 30000 }
  );
  return data;
}

export function getXaiPlotUrl(
  task: XaiTask,
  modelKey: XaiModelKey,
  plotName: 'importance_bar' | 'summary' | 'beeswarm' | 'dependence' | 'waterfall_sample'
): string {
  return `${API_BASE_URL}/api/xai/${task}/${modelKey}/plots/${plotName}`;
}

export async function downloadShapReportPdf(): Promise<string> {
  const filename = 'RailAI_SHAP_Explainability_Report.pdf';
  const res = await apiClient.post<Blob>(
    '/api/xai/report/generate',
    {},
    { responseType: 'blob', timeout: 60000 }
  );
  const contentType = String(res.headers['content-type'] || '');
  if (contentType.includes('application/json')) {
    const text = await res.data.text();
    let msg = 'Failed to generate SHAP Explainability PDF report.';
    try {
      const parsed = JSON.parse(text);
      msg = parsed.message || parsed.detail || msg;
    } catch {
      /* default message */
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
