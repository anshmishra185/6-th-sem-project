import { apiClient } from './api';

export interface BackendTrainItem {
  train_number: string;
  train_type: string;
  zone: string;
  zone_abbr: string;
  distance_km: number | null;
  num_scheduled_stops: number | null;
  scheduled_travel_hours: number | null;
  traction_type: string | null;
  is_electrified: number | null;
  has_lhb_coaches: number | null;
  journeys_recorded: number;
  delayed_count: number;
  on_time_count: number;
  avg_delay_minutes: number;
  on_time_rate_pct: number;
  top_delay_cause: string | null;
  delay_category: string;
}

export async function listBackendTrains(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/trains', { params });
  return data;
}

export async function getBackendTrain(trainId: string) {
  const { data } = await apiClient.get(`/api/trains/${encodeURIComponent(trainId)}`);
  return data as BackendTrainItem;
}

export async function searchBackendTrains(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/trains/search', { params });
  return data;
}

export async function getDelayedBackendTrains(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/trains/delays', { params });
  return data;
}

export async function getBackendTrainHistory(trainId: string, limit = 50) {
  const { data } = await apiClient.get(`/api/trains/history/${encodeURIComponent(trainId)}`, {
    params: { limit },
  });
  return data;
}
