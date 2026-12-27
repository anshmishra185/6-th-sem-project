import { apiClient, extractApiError } from './api';
import type { AnalyticsResponse, ModelMetricsResponse, TrainRecord } from '../types';
import {
  SAMPLE_ANALYTICS,
  SAMPLE_TRAINS,
  UNAVAILABLE_MODEL_METRICS,
} from './sampleData';

export async function fetchAnalytics(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<AnalyticsResponse> {
  try {
    const query: Record<string, string> = {};
    if (params?.start_date) query.start_date = params.start_date;
    if (params?.end_date) query.end_date = params.end_date;
    const res = await apiClient.get<Omit<AnalyticsResponse, 'source'>>('/api/analytics', {
      params: Object.keys(query).length ? query : undefined,
    });
    return { ...res.data, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      ...SAMPLE_ANALYTICS,
      source: 'demo',
      data_note: `${info.message} Showing clearly labelled illustrative sample data.`,
    };
  }
}

export async function fetchTrains(): Promise<{
  trains: TrainRecord[];
  source: 'live' | 'demo';
  message?: string;
}> {
  try {
    const res = await apiClient.get<
      TrainRecord[] | { items: Array<Record<string, unknown>> }
    >('/api/trains', { params: { page: 1, page_size: 100 } });
    if (Array.isArray(res.data)) {
      return { trains: res.data, source: 'live' };
    }
    const mapped: TrainRecord[] = (res.data.items || []).map((row) => ({
      train_number: String(row.train_number || ''),
      train_name: String(row.train_type || 'Indian Railways Service'),
      source_station: 'Dataset Record',
      source_code: String(row.zone_abbr || 'IR'),
      destination_station: String(row.zone || 'Zone'),
      destination_code: String(row.zone_abbr || 'IR'),
      zone: String(row.zone_abbr || ''),
      journey_date: '2018–2024',
      distance_km: Number(row.distance_km || 0),
      avg_historical_delay_min: Number(row.avg_delay_minutes || 0),
      on_time_rate_pct: Number(row.on_time_rate_pct || 0),
      delay_category: (row.delay_category as TrainRecord['delay_category']) || 'On Time (0–15 min)',
      journeys_analysed: Number(row.journeys_recorded || 0),
    }));
    return { trains: mapped, source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      trains: SAMPLE_TRAINS,
      source: 'demo',
      message: info.message,
    };
  }
}

export async function fetchModelMetrics(): Promise<ModelMetricsResponse> {
  try {
    const res = await apiClient.get<Omit<ModelMetricsResponse, 'source'>>('/api/models/metrics');
    return { ...res.data, available: Boolean(res.data.available), source: 'live' };
  } catch (err) {
    const info = extractApiError(err);
    return {
      ...UNAVAILABLE_MODEL_METRICS,
      training_notes: `${info.message} Real metrics will load automatically once the FastAPI model metrics endpoint is available.`,
      source: 'demo',
    };
  }
}
