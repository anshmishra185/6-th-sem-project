import { apiClient, extractApiError } from './api';
import type {
  CalibrationBin,
  ClassificationRequest,
  CompletePredictionResponse,
  ExplainabilityPredictionResponse,
  GlobalExplainabilityResponse,
  MonitoringOverviewResponse,
  MultiModelComparisonResponse,
  MultiModelEntry,
  PropagationNetworkResponse,
  ReliabilityEstimateResponse,
  ReliabilityMetricsResponse,
} from '../types';
import {
  getIllustrativeClassificationPreview,
  getIllustrativeDurationPreview,
} from './predictionService';

// =========================================================================
// 1. Explainable AI (SHAP) Service
// =========================================================================

export const ILLUSTRATIVE_GLOBAL_EXPLAINABILITY: GlobalExplainabilityResponse = {
  available: false,
  model_name: 'Tree Model (Pending FastAPI)',
  model_version: 'Illustrative UI Schema — No Model Loaded',
  explainer_method: 'SHAP TreeExplainer (Planned)',
  features: [
    {
      feature: 'Incoming Rake Delay Status',
      mean_abs_shap: 0.42,
      positive_share_pct: 74,
      description: 'Contributes strongly when the incoming rake arrives late (not causal proof).',
    },
    {
      feature: 'Season / Weather Window',
      mean_abs_shap: 0.28,
      positive_share_pct: 61,
      description: 'Captures seasonal fog (winter) and monsoon patterns in historical records.',
    },
    {
      feature: 'Departure Time Window',
      mean_abs_shap: 0.21,
      positive_share_pct: 55,
      description: 'Evening and night departures show distinct historical delay distributions.',
    },
    {
      feature: 'Route Distance (km)',
      mean_abs_shap: 0.17,
      positive_share_pct: 48,
      description: 'Longer journeys have greater cumulative exposure to en-route disturbances.',
    },
    {
      feature: 'Scheduled Stop Count',
      mean_abs_shap: 0.14,
      positive_share_pct: 52,
      description: 'Number of intermediate scheduled halts along the journey corridor.',
    },
    {
      feature: 'Railway Zone Indicator',
      mean_abs_shap: 0.11,
      positive_share_pct: 45,
      description: 'Historical punctuality distribution varies across recorded zones.',
    },
  ],
  beeswarm_samples: [],
  note: 'Illustrative UI preview showing the schema for SHAP TreeExplainer global importance. Connect FastAPI GET /api/explainability/global to display real model SHAP values.',
  source: 'demo',
};

export function getIllustrativePredictionExplanation(
  predictionId = 'PREVIEW-UI-001',
  trainNumber = '12952'
): ExplainabilityPredictionResponse {
  return {
    prediction_id: predictionId,
    train_number: trainNumber,
    train_name: 'Illustrative Corridor Example',
    route: 'NDLS → MMCT',
    predicted_outcome: 'Delayed',
    delay_probability: 68,
    base_value: 38,
    model_name: 'CatBoost / XGBoost (Placeholder)',
    model_version: 'Illustrative Preview (No Trained Model)',
    explainer_method: 'SHAP TreeExplainer (UI Layout Preview)',
    contributions: [
      {
        feature: 'Incoming rake status',
        display_value: 'Delayed (30–60m)',
        shap_value: 19,
        direction: 'increases_risk',
      },
      {
        feature: 'Season window',
        display_value: 'Winter (fog season)',
        shap_value: 11,
        direction: 'increases_risk',
      },
      {
        feature: 'Departure hour',
        display_value: '16:00 (Evening peak)',
        shap_value: 6,
        direction: 'increases_risk',
      },
      {
        feature: 'Scheduled stops',
        display_value: '7 intermediate halts',
        shap_value: -4,
        direction: 'reduces_risk',
      },
      {
        feature: 'Route priority category',
        display_value: 'WR / Superfast sample',
        shap_value: -2,
        direction: 'reduces_risk',
      },
    ],
    summary_text:
      'Incoming-rake information contributed positively to the model’s predicted delay risk, alongside seasonal and departure-window inputs. Fewer scheduled stops slightly reduced the predicted risk relative to the baseline.',
    caveat:
      'SHAP values describe how each input feature shifted this model’s prediction from the baseline. They must NOT be interpreted as proven physical or operational causes of real-world delays.',
    timestamp: new Date().toISOString(),
    source: 'demo',
  };
}

export async function fetchGlobalExplainability(): Promise<GlobalExplainabilityResponse> {
  try {
    const res = await apiClient.get<Omit<GlobalExplainabilityResponse, 'source'>>(
      '/api/explainability/global'
    );
    return { ...res.data, available: true, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      ...ILLUSTRATIVE_GLOBAL_EXPLAINABILITY,
      note: `${info.message} Showing empty beeswarm and illustrative schema layout only.`,
      source: 'demo',
    };
  }
}

export async function fetchPredictionExplanation(
  predictionId: string
): Promise<{ data: ExplainabilityPredictionResponse | null; error: string | null }> {
  try {
    const res = await apiClient.get<Omit<ExplainabilityPredictionResponse, 'source'>>(
      `/api/explainability/prediction/${encodeURIComponent(predictionId)}`
    );
    return { data: { ...res.data, source: 'live' }, error: null };
  } catch (err) {
    return { data: null, error: extractApiError(err).message };
  }
}

export async function generateExplanation(
  predictionId: string
): Promise<{ data: ExplainabilityPredictionResponse | null; error: string | null }> {
  try {
    const res = await apiClient.post<Omit<ExplainabilityPredictionResponse, 'source'>>(
      '/api/explainability/generate',
      { prediction_id: predictionId }
    );
    return { data: { ...res.data, source: 'live' }, error: null };
  } catch (err) {
    return { data: null, error: extractApiError(err).message };
  }
}

// =========================================================================
// 2. Multi-Model Intelligence Service
// =========================================================================

export const PENDING_MULTI_MODEL_LIST: MultiModelEntry[] = [
  {
    id: 'catboost-clf',
    model_name: 'CatBoost Classifier',
    family: 'CatBoost',
    task: 'classification',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation ROC-AUC / F1',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    brier_score: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
  {
    id: 'xgboost-clf',
    model_name: 'XGBoost Classifier',
    family: 'XGBoost',
    task: 'classification',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation ROC-AUC / F1',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    brier_score: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
  {
    id: 'lightgbm-clf',
    model_name: 'LightGBM Classifier',
    family: 'LightGBM',
    task: 'classification',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation ROC-AUC / F1',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    brier_score: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
  {
    id: 'catboost-reg',
    model_name: 'CatBoost Regressor',
    family: 'CatBoost',
    task: 'regression',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation MAE / RMSE',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
  {
    id: 'xgboost-reg',
    model_name: 'XGBoost Regressor',
    family: 'XGBoost',
    task: 'regression',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation MAE / RMSE',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
  {
    id: 'lightgbm-reg',
    model_name: 'LightGBM Regressor',
    family: 'LightGBM',
    task: 'regression',
    version: 'Pending Training',
    status: 'Awaiting Training',
    trained_at: null,
    data_split: 'Chronological Split (TBD)',
    evaluation_method: 'Validation MAE / RMSE',
    accuracy: null,
    precision: null,
    recall: null,
    f1_score: null,
    roc_auc: null,
    mae: null,
    rmse: null,
    r2_score: null,
  },
];

export async function fetchMultiModelComparison(): Promise<MultiModelComparisonResponse> {
  try {
    const res = await apiClient.get<Omit<MultiModelComparisonResponse, 'source'>>(
      '/api/models/comparison'
    );
    return {
      ...res.data,
      available: Boolean(res.data.available),
      models: res.data.models?.length ? res.data.models : PENDING_MULTI_MODEL_LIST,
      source: 'live',
    };
  } catch (err) {
    const info = extractApiError(err);
    return {
      available: false,
      best_classification_model: null,
      best_regression_model: null,
      selection_criterion: 'Selected on chronological validation set (never test set)',
      models: PENDING_MULTI_MODEL_LIST,
      roc_curves: [],
      evaluation_note: `${info.message} Evaluation metrics remain "—" until real trained model artifacts are served by FastAPI.`,
      source: 'demo',
    };
  }
}

// =========================================================================
// 3. Two-Stage Complete Prediction Service
// =========================================================================

export async function predictComplete(
  payload: ClassificationRequest
): Promise<{
  data: CompletePredictionResponse | null;
  error: string | null;
  isBackendUnavailable: boolean;
}> {
  try {
    const res = await apiClient.post<Omit<CompletePredictionResponse, 'source'>>(
      '/api/predict/complete',
      payload
    );
    return {
      data: { ...res.data, source: 'live' },
      error: null,
      isBackendUnavailable: false,
    };
  } catch (err) {
    const info = extractApiError(err);
    return { data: null, error: info.message, isBackendUnavailable: info.isNetworkError };
  }
}

export function getIllustrativeCompletePreview(
  input: ClassificationRequest
): CompletePredictionResponse {
  const classification = getIllustrativeClassificationPreview(input);
  const duration =
    classification.prediction === 'Delayed' ? getIllustrativeDurationPreview(input) : null;
  return {
    prediction_id: classification.prediction_id,
    train_number: classification.train_number,
    classification,
    duration,
    reliability_note:
      'Illustrative UI preview only. Connect FastAPI for conformal prediction intervals (e.g., 90% coverage target) calibrated on a held-out set.',
    timestamp: new Date().toISOString(),
    source: 'demo',
  };
}

// =========================================================================
// 4. Railway Delay Propagation Network Service
// =========================================================================

export const EXPERIMENTAL_PROPAGATION_NETWORK: PropagationNetworkResponse = {
  available: false,
  experimental: true,
  nodes: [
    {
      id: 'NDLS',
      label: 'NDLS',
      sublabel: 'New Delhi Junction',
      type: 'station',
      risk: 'Medium',
      delay_min: null,
      zone: 'NR',
      x: 110,
      y: 190,
      summary: 'Major origin/terminal hub in illustrative topology. Live congestion telemetry is not connected.',
    },
    {
      id: 'T12952',
      label: '12952',
      sublabel: 'Tejas Rajdhani',
      type: 'train',
      risk: 'Low',
      delay_min: null,
      zone: 'WR',
      x: 310,
      y: 90,
      summary: 'Illustrative service node. Shared-rake dependency not yet verified with linked event data.',
    },
    {
      id: 'T12302',
      label: '12302',
      sublabel: 'Howrah Rajdhani',
      type: 'train',
      risk: 'Medium',
      delay_min: null,
      zone: 'ER',
      x: 320,
      y: 195,
      summary: 'Illustrative corridor service between NDLS and HWH. Requires station-event timestamps for GNN scoring.',
    },
    {
      id: 'T12394',
      label: '12394',
      sublabel: 'Sampoorna Kranti',
      type: 'train',
      risk: 'High',
      delay_min: null,
      zone: 'ECR',
      x: 310,
      y: 300,
      summary: 'Illustrative higher-sensitivity node highlighting how incoming-rake delays are explored experimentally.',
    },
    {
      id: 'CNB',
      label: 'CNB',
      sublabel: 'Kanpur Central',
      type: 'station',
      risk: 'High',
      delay_min: null,
      zone: 'NCR',
      x: 525,
      y: 235,
      summary: 'Illustrative intermediate junction connecting multiple eastern corridor services.',
    },
    {
      id: 'BPL',
      label: 'BPL',
      sublabel: 'Bhopal Junction',
      type: 'station',
      risk: 'Low',
      delay_min: null,
      zone: 'WCR',
      x: 525,
      y: 95,
      summary: 'Illustrative western/southern corridor node.',
    },
    {
      id: 'PNBE',
      label: 'PNBE',
      sublabel: 'Patna Junction',
      type: 'station',
      risk: 'High',
      delay_min: null,
      zone: 'ECR',
      x: 725,
      y: 300,
      summary: 'Illustrative downstream station node awaiting linked rake-cycle telemetry.',
    },
    {
      id: 'HWH',
      label: 'HWH',
      sublabel: 'Howrah Junction',
      type: 'station',
      risk: 'Medium',
      delay_min: null,
      zone: 'ER',
      x: 725,
      y: 190,
      summary: 'Eastern Railway terminal node in experimental network topology.',
    },
    {
      id: 'MMCT',
      label: 'MMCT',
      sublabel: 'Mumbai Central',
      type: 'station',
      risk: 'Low',
      delay_min: null,
      zone: 'WR',
      x: 725,
      y: 85,
      summary: 'Western Railway terminal node in experimental network topology.',
    },
  ],
  edges: [
    {
      id: 'e1',
      source: 'NDLS',
      target: 'T12952',
      relationship: 'consecutive_event',
      risk: 'Low',
      label: 'Departure link (schema)',
      verified: false,
    },
    {
      id: 'e2',
      source: 'NDLS',
      target: 'T12302',
      relationship: 'consecutive_event',
      risk: 'Medium',
      label: 'Departure link (schema)',
      verified: false,
    },
    {
      id: 'e3',
      source: 'NDLS',
      target: 'T12394',
      relationship: 'shared_rake',
      risk: 'High',
      label: 'Incoming rake proxy',
      verified: false,
    },
    {
      id: 'e4',
      source: 'T12952',
      target: 'BPL',
      relationship: 'consecutive_event',
      risk: 'Low',
      label: 'Corridor link (schema)',
      verified: false,
    },
    {
      id: 'e5',
      source: 'BPL',
      target: 'MMCT',
      relationship: 'operational_link',
      risk: 'Low',
      label: 'Terminal event (schema)',
      verified: false,
    },
    {
      id: 'e6',
      source: 'T12302',
      target: 'CNB',
      relationship: 'consecutive_event',
      risk: 'Medium',
      label: 'Junction event (schema)',
      verified: false,
    },
    {
      id: 'e7',
      source: 'T12394',
      target: 'CNB',
      relationship: 'shared_rake',
      risk: 'High',
      label: 'Turnaround coupling (exp.)',
      verified: false,
    },
    {
      id: 'e8',
      source: 'CNB',
      target: 'HWH',
      relationship: 'operational_link',
      risk: 'Medium',
      label: 'Downstream segment',
      verified: false,
    },
    {
      id: 'e9',
      source: 'CNB',
      target: 'PNBE',
      relationship: 'shared_rake',
      risk: 'High',
      label: 'Downstream risk proxy',
      verified: false,
    },
    {
      id: 'e10',
      source: 'T12302',
      target: 'T12394',
      relationship: 'operational_link',
      risk: 'Medium',
      label: 'Corridor overlap (exp.)',
      verified: false,
    },
  ],
  caveat:
    'EXPERIMENTAL GRAPH SCHEMA ONLY — Journey-level Kaggle data does not prove causal train-to-train propagation. Edges represent conceptual schema links awaiting verified station-event timestamps, rake IDs, and PyTorch Geometric GNN inference.',
  source: 'demo',
};

export async function fetchPropagationNetwork(): Promise<PropagationNetworkResponse> {
  try {
    const res = await apiClient.get<Omit<PropagationNetworkResponse, 'source'>>(
      '/api/propagation/network'
    );
    return { ...res.data, available: true, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      ...EXPERIMENTAL_PROPAGATION_NETWORK,
      caveat: `${info.message} Displaying conceptual experimental network graph with NO live propagation predictions.`,
      source: 'demo',
    };
  }
}

// =========================================================================
// 5. Prediction Reliability & Conformal Prediction Service
// =========================================================================

export const ILLUSTRATIVE_RELIABILITY_BINS: CalibrationBin[] = [
  { predicted_prob: 10, observed_freq: 12, count: 140 },
  { predicted_prob: 25, observed_freq: 22, count: 210 },
  { predicted_prob: 40, observed_freq: 43, count: 185 },
  { predicted_prob: 55, observed_freq: 51, count: 195 },
  { predicted_prob: 70, observed_freq: 67, count: 162 },
  { predicted_prob: 85, observed_freq: 82, count: 118 },
];

export async function fetchReliabilityMetrics(): Promise<ReliabilityMetricsResponse> {
  try {
    const res = await apiClient.get<Omit<ReliabilityMetricsResponse, 'source'>>(
      '/api/reliability/metrics'
    );
    return { ...res.data, available: true, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      available: false,
      brier_score: null,
      expected_calibration_error: null,
      empirical_coverage_pct: null,
      target_coverage_pct: 90,
      mean_interval_width_min: null,
      calibration_samples: null,
      method: 'Split Conformal Prediction (Held-out calibration set)',
      bins: [],
      note: `${info.message} Calibration metrics remain "—" until real validation/calibration outputs are returned by FastAPI.`,
      source: 'demo',
    };
  }
}

export function getIllustrativeReliabilityEstimate(
  trainNumber = '12952',
  coverageTarget = 90
): ReliabilityEstimateResponse {
  const halfWidth = coverageTarget >= 95 ? 18 : coverageTarget >= 90 ? 12 : 8;
  const center = 35;
  return {
    prediction_id: 'PREVIEW-CP-001',
    train_number: trainNumber,
    predicted_delay_minutes: center,
    lower_bound_minutes: Math.max(0, center - halfWidth + 2),
    upper_bound_minutes: center + halfWidth + 1,
    target_coverage_pct: coverageTarget,
    interval_width_minutes: halfWidth * 2 - 1,
    method: 'Split Conformal Prediction (Illustrative UI Example)',
    calibration_set_size: null,
    model_version: 'Illustrative Placeholder (No Model)',
    predicted_probability: 68,
    is_calibrated_probability: false,
    note: 'Illustrative example only (NOT conformal output from a real calibration dataset). Connect FastAPI POST /api/reliability/estimate for verified intervals.',
    source: 'demo',
  };
}

export async function estimateReliability(
  trainNumber: string,
  coverageTarget: number
): Promise<{ data: ReliabilityEstimateResponse | null; error: string | null }> {
  try {
    const res = await apiClient.post<Omit<ReliabilityEstimateResponse, 'source'>>(
      '/api/reliability/estimate',
      { train_number: trainNumber, coverage_target: coverageTarget / 100 }
    );
    return { data: { ...res.data, source: 'live' }, error: null };
  } catch (err) {
    return { data: null, error: extractApiError(err).message };
  }
}

// =========================================================================
// 6. Model Monitoring Service
// =========================================================================

export async function fetchMonitoringOverview(): Promise<MonitoringOverviewResponse> {
  try {
    const res = await apiClient.get<Omit<MonitoringOverviewResponse, 'source'>>(
      '/api/monitoring/overview'
    );
    return { ...res.data, available: true, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      available: false,
      active_versions: [
        {
          task: 'Classification',
          model_name: 'CatBoost / XGBoost / LightGBM',
          version: 'Awaiting Model Artifact',
          last_trained: null,
          validation_summary: 'Metrics pending backend',
          status: 'Awaiting Backend',
        },
        {
          task: 'Regression',
          model_name: 'CatBoost / XGBoost / LightGBM',
          version: 'Awaiting Model Artifact',
          last_trained: null,
          validation_summary: 'MAE / RMSE pending backend',
          status: 'Awaiting Backend',
        },
        {
          task: 'Propagation',
          model_name: 'NetworkX / PyTorch Geometric GNN',
          version: 'Experimental Schema',
          last_trained: null,
          validation_summary: 'Requires linked event data',
          status: 'Experimental',
        },
      ],
      prediction_volume: [],
      data_quality_checks: [
        {
          check: 'Leakage prevention audit',
          status: 'Pending Data',
          detail: 'Requires chronological split verification in FastAPI training pipeline.',
        },
        {
          check: 'Schema validation (Pydantic)',
          status: 'Passed',
          detail: 'Frontend Zod form validation active; mirrors expected FastAPI input schema.',
        },
        {
          check: 'Missing value imputation fit scope',
          status: 'Pending Data',
          detail: 'Preprocessing transformers must be fitted on training split only.',
        },
        {
          check: 'Calibration set independence',
          status: 'Pending Data',
          detail: 'Conformal calibration set must remain disjoint from training folds.',
        },
      ],
      drift_status: {
        available: false,
        psi_score: null,
        summary:
          'Model drift indicators are only calculated when both reference training distributions and live production inference logs are available.',
      },
      retraining_history: [],
      note: `${info.message} Drift scores and production volume remain blank until real telemetry is connected.`,
      source: 'demo',
    };
  }
}
