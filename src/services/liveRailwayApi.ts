import { apiClient } from './api';

export interface LiveProviderInfo {
  source_key: string;
  display_name: string;
  source_type: 'railway' | 'weather';
  is_configured: boolean;
  connected: boolean;
  status: string;
  missing_env_vars?: string[];
  configuration_hint?: string | null;
  base_url?: string | null;
  docs_url?: string | null;
  auth_required: boolean;
  free_tier_note?: string | null;
  rate_limit_note?: string | null;
  message: string;
  last_checked_at_utc?: string | null;
  last_checked_at_ist?: string | null;
  last_success_at_utc?: string | null;
  last_success_at_ist?: string | null;
  last_error?: string | null;
  last_request_id?: string | null;
  last_latency_ms?: number | null;
  plan?: string | null;
  credits_remaining?: number | null;
  rate_limit_limit?: number | null;
  rate_limit_remaining?: number | null;
  rate_limit_day_remaining?: number | null;
  rate_limit_reset?: string | null;
}

export interface LiveProvidersResponse {
  railway_connected: boolean;
  railway_status: string;
  railway_missing_env_vars?: string[];
  railway_configuration_hint?: string | null;
  weather_connected: boolean;
  weather_status: string;
  providers: LiveProviderInfo[];
  checked_at_utc: string;
  checked_at_ist: string;
}

export interface LiveStationSummary {
  station_code: string;
  station_name: string;
  zone: string;
  latitude: number;
  longitude: number;
}

export interface LiveWeatherPayload {
  available: boolean;
  station_code: string;
  station_name: string;
  latitude?: number | null;
  longitude?: number | null;
  temperature_c?: number | null;
  apparent_temperature_c?: number | null;
  relative_humidity_pct?: number | null;
  precipitation_mm?: number | null;
  wind_speed_kmh?: number | null;
  visibility_m?: number | null;
  weather_code?: number | null;
  condition_label?: string | null;
  is_day?: boolean | null;
  provider: string;
  attribution?: string | null;
  is_live: boolean;
  freshness_status: string;
  observed_at_utc?: string | null;
  observed_at_ist?: string | null;
  retrieved_at_utc?: string | null;
  retrieved_at_ist?: string | null;
  age_seconds?: number | null;
  ml_schema_note: string;
  message?: string | null;
}

export interface LiveFreshnessResponse {
  checked_at_utc: string;
  checked_at_ist: string;
  policies: {
    railway_cache_ttl_seconds: number;
    railway_stale_after_seconds: number;
    weather_cache_ttl_seconds: number;
  };
  railway_status_cache: {
    stored_records: number;
    stored_station_events: number;
    stored_schedules: number;
    freshness_status: string;
    latest_retrieved_at_ist?: string | null;
    age_seconds?: number | null;
  };
  weather_cache: {
    stored_observations: number;
    freshness_status: string;
    latest_station_code?: string | null;
    latest_retrieved_at_ist?: string | null;
    age_seconds?: number | null;
  };
}

export interface LiveRunningStatus {
  train_number: string;
  train_name?: string | null;
  journey_date?: string | null;
  current_station_code?: string | null;
  current_station_name?: string | null;
  last_reported_station?: string | null;
  next_station?: string | null;
  running_status?: string | null;
  reported_delay_minutes?: number | null;
  scheduled_departure?: string | null;
  actual_departure?: string | null;
  scheduled_arrival?: string | null;
  actual_arrival?: string | null;
  estimated_arrival?: string | null;
  data_source: string;
  is_live: boolean;
  freshness_status: string;
  observed_at_ist?: string | null;
  retrieved_at_ist?: string | null;
  age_seconds?: number | null;
  request_id?: string | null;
  credits_remaining?: number | null;
  provider_freshness?: { mode?: string; state?: string; age_seconds?: number; retrieved_at?: string } | null;
  progress_percent?: number | null;
  speed_kmph?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  confidence?: string | null;
}

export interface LiveCompatibilityResult {
  compatible: boolean;
  required_feature_count: number;
  present_feature_count: number;
  missing_feature_count: number;
  present_features: string[];
  missing_features: string[];
  non_model_weather_fields_ignored: string[];
  reason: string;
}

export async function fetchLiveProviders(verify = false): Promise<LiveProvidersResponse> {
  const { data } = await apiClient.get<LiveProvidersResponse>('/api/live/providers/status', {
    params: verify ? { verify: true } : undefined,
  });
  return data;
}

export async function verifyRailwayProvider(): Promise<LiveProvidersResponse> {
  const { data } = await apiClient.post<LiveProvidersResponse>('/api/live/providers/verify');
  return data;
}

export async function fetchLiveFreshness(): Promise<LiveFreshnessResponse> {
  const { data } = await apiClient.get<LiveFreshnessResponse>('/api/live/data/freshness');
  return data;
}

export async function fetchLiveStations(q = ''): Promise<{ count: number; stations: LiveStationSummary[] }> {
  const { data } = await apiClient.get('/api/live/stations/search', { params: { q } });
  return data;
}

export async function fetchLiveWeather(station: string, refresh = false): Promise<LiveWeatherPayload> {
  const { data } = await apiClient.get<LiveWeatherPayload>('/api/live/weather', {
    params: { station, refresh },
  });
  return data;
}

export async function searchLiveTrains(q: string, date?: string): Promise<any> {
  const { data } = await apiClient.get('/api/live/trains/search', {
    params: { q, ...(date ? { date } : {}) },
  });
  return data;
}

export async function fetchLiveTrainStatus(trainNumber: string, refresh = false, date?: string): Promise<any> {
  if (refresh) {
    const { data } = await apiClient.post(`/api/live/trains/${trainNumber}/refresh`, null, {
      params: date ? { date } : undefined,
    });
    return data;
  }
  const { data } = await apiClient.get(`/api/live/trains/${trainNumber}/status`, {
    params: date ? { date } : undefined,
  });
  return data;
}

export async function fetchLiveSchedule(trainNumber: string): Promise<any> {
  const { data } = await apiClient.get(`/api/live/trains/${trainNumber}/schedule`);
  return data;
}

export async function fetchStationInfo(stationCode: string): Promise<any> {
  const { data } = await apiClient.get(`/api/live/stations/${stationCode}`);
  return data;
}

export async function checkLiveMLCompatibility(
  liveContext: Record<string, any>,
  userSuppliedFeatures: Record<string, any> = {}
): Promise<LiveCompatibilityResult> {
  const { data } = await apiClient.post<LiveCompatibilityResult>('/api/live/predict/compatibility', {
    live_context: liveContext,
    user_supplied_features: userSuppliedFeatures,
  });
  return data;
}

export async function downloadLiveRailwayPdf(): Promise<string> {
  const filename = 'RailAI_Live_Railway_Data_Report.pdf';
  const res = await apiClient.post<Blob>(
    '/api/live/report/generate',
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
