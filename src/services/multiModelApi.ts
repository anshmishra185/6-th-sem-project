import { apiClient } from './api';
import type { ClassificationRequest, ConfusionMatrix } from '../types';

export type SelectionCriterion = 'balanced' | 'roc_auc' | 'f1_score' | 'speed';

export interface DetailedModelInfo {
  model_key: 'catboost' | 'xgboost' | 'lightgbm';
  id: string;
  family: string;
  model_name: string;
  version: string;
  task: string;
  loaded: boolean;
  status: string;
  validation_status: string;
  trained_at: string | null;
  training_time_seconds: number | null;
  best_iteration: number | null;
  data_split: string;
  test_rows: number | null;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1_score: number | null;
  roc_auc: number | null;
  confusion_matrix: ConfusionMatrix | null;
  batch_inference_ms_214k: number | null;
  is_calibrated: boolean;
  calibration_status: string;
  feature_count: number;
  error: string | null;
}

export interface AvailableModelsResponse {
  total: number;
  loaded_count: number;
  models: DetailedModelInfo[];
  supported_criteria: Record<SelectionCriterion, string>;
}

export interface BestModelResponse {
  criterion: SelectionCriterion;
  criterion_description: string;
  selected_model: DetailedModelInfo;
  ranking: {
    model_key: string;
    model_name: string;
    version: string;
    score: number;
    roc_auc: number | null;
    f1_score: number | null;
    accuracy: number | null;
    batch_inference_ms_214k: number | null;
  }[];
  reason: string;
  disclaimer: string;
}

export interface CompareAllModelRow {
  model_key: string;
  model_name: string;
  version: string;
  available: boolean;
  prediction: 'Delayed' | 'On Time' | null;
  probability: number | null;
  probability_pct: number | null;
  inference_time_ms: number | null;
  imputed_feature_count?: number;
  is_calibrated_probability?: boolean;
  error: string | null;
}

export interface CompareAllResponse {
  status: string;
  models_compared: number;
  models_available: number;
  results: CompareAllModelRow[];
  agreement: {
    unanimous: boolean;
    disagreement: boolean;
    delayed_count: number;
    on_time_count: number;
    summary: string;
    warning: string | null;
  };
  calibration_note: string;
  timestamp: string;
}

export async function fetchAvailableModels(): Promise<AvailableModelsResponse> {
  const { data } = await apiClient.get<AvailableModelsResponse>('/api/models/available');
  return data;
}

export async function fetchBestModel(
  criterion: SelectionCriterion = 'balanced'
): Promise<BestModelResponse> {
  const { data } = await apiClient.get<BestModelResponse>('/api/models/best', {
    params: { criterion },
  });
  return data;
}

export async function compareAllModels(
  payload: ClassificationRequest
): Promise<CompareAllResponse> {
  const { data } = await apiClient.post<CompareAllResponse>('/api/predict/compare-all', payload);
  return data;
}
