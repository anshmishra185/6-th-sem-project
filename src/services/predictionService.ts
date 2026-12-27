import { apiClient, extractApiError } from './api';
import type {
  ClassificationRequest,
  ClassificationResponse,
  DurationResponse,
  PredictionHistoryRecord,
  PropagationRiskResponse,
} from '../types';
import { SAMPLE_HISTORY } from './sampleData';

export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
  isBackendUnavailable: boolean;
}

export type ClassificationModelKey = 'catboost' | 'xgboost' | 'lightgbm' | 'best';

export async function predictClassification(
  payload: ClassificationRequest,
  model: ClassificationModelKey = 'catboost'
): Promise<ServiceResult<ClassificationResponse>> {
  const endpoint =
    model === 'best'
      ? '/api/predict/multi-model'
      : model === 'xgboost'
        ? '/api/predict/xgboost/classification'
        : model === 'lightgbm'
          ? '/api/predict/lightgbm/classification'
          : '/api/predict/classification';
  const requestBody =
    model === 'best' ? { model: 'best', criterion: 'balanced', ...payload } : payload;
  try {
    const res = await apiClient.post<Record<string, unknown>>(endpoint, requestBody);
    const body = res.data || {};
    const nestedPred =
      typeof body.prediction === 'object' && body.prediction !== null
        ? (body.prediction as Record<string, unknown>)
        : null;
    const nestedModel =
      typeof body.model === 'object' && body.model !== null
        ? (body.model as Record<string, unknown>)
        : null;

    const outcome = (nestedPred?.class ?? body.prediction ?? 'On Time') as
      | 'Delayed'
      | 'On Time';
    const probPct =
      typeof body.delay_probability === 'number'
        ? body.delay_probability
        : typeof nestedPred?.probability_pct === 'number'
          ? nestedPred.probability_pct
          : typeof nestedPred?.probability === 'number'
            ? Math.round(nestedPred.probability * 1000) / 10
            : 0;

    const normalized: ClassificationResponse = {
      prediction_id: String(body.prediction_id ?? `CB-${Date.now()}`),
      train_number: String(body.train_number ?? payload.train_number),
      prediction: outcome,
      delay_probability: probPct,
      confidence_level: (body.confidence_level as 'High' | 'Moderate' | 'Low') ?? 'Moderate',
      confidence_note: String(
        body.confidence_note ??
          'Raw predicted probability from trained CatBoostClassifier (uncalibrated).'
      ),
      is_calibrated_probability: Boolean(body.is_calibrated_probability),
      model_version: String(
        body.model_version ??
          `${nestedModel?.name ?? 'CatBoostClassifier'} v${nestedModel?.version ?? '1.0'}`
      ),
      timestamp: String(body.timestamp ?? new Date().toISOString()),
      contributing_features: Array.isArray(body.contributing_features)
        ? (body.contributing_features as ClassificationResponse['contributing_features'])
        : undefined,
      source: 'live',
    };
    return {
      data: normalized,
      error: null,
      isBackendUnavailable: false,
    };
  } catch (err) {
    const info = extractApiError(err);
    return {
      data: null,
      error: info.message,
      isBackendUnavailable: info.isNetworkError,
    };
  }
}

export async function predictDuration(
  payload: ClassificationRequest,
  model: ClassificationModelKey = 'best'
): Promise<ServiceResult<DurationResponse>> {
  const endpoint =
    model === 'catboost'
      ? '/api/regression/catboost/predict'
      : model === 'xgboost'
        ? '/api/regression/xgboost/predict'
        : model === 'lightgbm'
          ? '/api/regression/lightgbm/predict'
          : '/api/regression/predict';
  const body = model === 'best' ? { model: 'best', criterion: 'balanced', ...payload } : payload;
  try {
    const res = await apiClient.post<Record<string, unknown>>(endpoint, body);
    const d = res.data || {};
    const statusRaw = String(d.status_label ?? d.status ?? 'Minor Delay');
    const validStatus: DurationResponse['status'] =
      statusRaw === 'On Time Expected' ||
      statusRaw === 'Minor Delay' ||
      statusRaw === 'Moderate Delay' ||
      statusRaw === 'Severe Delay'
        ? statusRaw
        : 'Minor Delay';
    const normalized: DurationResponse = {
      prediction_id: String(d.prediction_id ?? `REG-${Date.now()}`),
      train_number: String(d.train_number ?? payload.train_number),
      predicted_delay_minutes: Number(d.predicted_delay_minutes ?? 0),
      lower_bound_minutes:
        typeof d.lower_bound_minutes === 'number' ? d.lower_bound_minutes : undefined,
      upper_bound_minutes:
        typeof d.upper_bound_minutes === 'number' ? d.upper_bound_minutes : undefined,
      status: validStatus,
      model_version: String(d.model_version ?? d.model ?? 'Regression Model'),
      timestamp: String(d.timestamp ?? new Date().toISOString()),
      source: 'live',
    };
    return {
      data: normalized,
      error: null,
      isBackendUnavailable: false,
    };
  } catch (err) {
    const info = extractApiError(err);
    return {
      data: null,
      error: info.message,
      isBackendUnavailable: info.isNetworkError,
    };
  }
}

export async function predictPropagationRisk(
  payload: ClassificationRequest
): Promise<ServiceResult<PropagationRiskResponse>> {
  try {
    const res = await apiClient.post<Omit<PropagationRiskResponse, 'source'>>(
      '/api/predict/propagation-risk',
      payload
    );
    return {
      data: { ...res.data, source: 'live' },
      error: null,
      isBackendUnavailable: false,
    };
  } catch (err) {
    const info = extractApiError(err);
    return {
      data: null,
      error: info.message,
      isBackendUnavailable: info.isNetworkError,
    };
  }
}

export async function fetchPredictionHistory(): Promise<{
  records: PredictionHistoryRecord[];
  source: 'live' | 'demo';
  message?: string;
}> {
  try {
    const res = await apiClient.get<Array<Record<string, unknown>>>('/api/predictions');
    const records: PredictionHistoryRecord[] = (res.data || []).map((r, idx) => {
      // Handle full PredictionHistoryRecord if ML integration is added later
      if (typeof r.prediction_id === 'string' && typeof r.origin === 'string') {
        return { ...(r as unknown as PredictionHistoryRecord), source: 'live' };
      }
      // Safely map backend placeholder request log rows without fabricating predictions
      return {
        prediction_id: `REQ-${String(r.id ?? idx + 1)}`,
        train_number: String(r.train_number ?? '—'),
        train_name: 'Placeholder Request Log (No ML)',
        origin: String(r.endpoint ?? '/api/predict'),
        destination: String(r.service_status ?? 'not_configured'),
        prediction: 'On Time',
        delay_probability: 0,
        estimated_delay_min: 0,
        incoming_rake_status: 'ML not configured',
        created_at: String(r.created_at ?? new Date().toISOString()),
        source: 'live',
      };
    });
    return {
      records,
      source: 'live',
    };
  } catch (err) {
    const info = extractApiError(err);
    return {
      records: SAMPLE_HISTORY,
      source: 'demo',
      message: info.message,
    };
  }
}

/**
 * Static, deterministic illustrative placeholder ONLY for explicit UI preview.
 * Never claims to be generated by an ML model.
 */
export function getIllustrativeClassificationPreview(
  input: ClassificationRequest
): ClassificationResponse {
  return {
    prediction_id: 'PREVIEW-UI-001',
    train_number: input.train_number || '12952',
    prediction: 'Delayed',
    delay_probability: 68,
    confidence_level: 'Moderate',
    confidence_note:
      'Placeholder UI preview only — not generated by an ML model. Connect FastAPI to receive calibrated probability and model confidence.',
    is_calibrated_probability: false,
    model_version: 'Illustrative Placeholder (No Model)',
    timestamp: new Date().toISOString(),
    contributing_features: [
      {
        feature: 'Incoming rake status',
        impact: 0.34,
        direction: 'increases_risk',
        value: input.incoming_rake_status,
      },
      {
        feature: 'Season / weather window',
        impact: 0.19,
        direction: 'increases_risk',
        value: input.season || 'Winter',
      },
      {
        feature: 'Departure time window',
        impact: 0.12,
        direction: 'increases_risk',
        value: `${String(input.departure_hour).padStart(2, '0')}:00`,
      },
      {
        feature: 'Corridor priority (illustrative)',
        impact: -0.09,
        direction: 'reduces_risk',
        value: input.zone || 'NR',
      },
    ],
    source: 'demo',
  };
}

export function getIllustrativeDurationPreview(
  input: ClassificationRequest
): DurationResponse {
  return {
    prediction_id: 'PREVIEW-DUR-001',
    train_number: input.train_number || '12952',
    predicted_delay_minutes: 35,
    lower_bound_minutes: 22,
    upper_bound_minutes: 51,
    status: 'Minor Delay',
    model_version: 'Illustrative Placeholder (No Model)',
    timestamp: new Date().toISOString(),
    source: 'demo',
  };
}

export function getIllustrativePropagationPreview(
  input: ClassificationRequest
): PropagationRiskResponse {
  return {
    prediction_id: 'PREVIEW-PROP-001',
    train_number: input.train_number || '12952',
    risk_level: 'Medium',
    risk_score: 56,
    incoming_rake_status: input.incoming_rake_status,
    incoming_rake_delay_min: input.incoming_rake_delay_min ?? 35,
    downstream_impact_summary:
      'Illustrative placeholder layout only. Actual train-to-train delay propagation has NOT been modeled or established from a single incoming-rake feature.',
    experimental: true,
    indicators: [
      {
        name: 'Incoming Rake Status',
        value: input.incoming_rake_status,
        weight: 'Primary (illustrative)',
        status: input.incoming_rake_status === 'On Time' ? 'Low' : 'Medium',
      },
      {
        name: 'Turnaround Buffer',
        value: 'Not yet supplied by API',
        weight: 'Pending dataset field',
        status: 'Medium',
      },
      {
        name: 'Junction Slot Congestion',
        value: 'Requires operational feed',
        weight: 'Unavailable',
        status: 'Low',
      },
    ],
    caveat:
      'Experimental module: incoming-rake delay correlation alone does not prove causal train-to-train propagation across the network.',
    timestamp: new Date().toISOString(),
    source: 'demo',
  };
}
