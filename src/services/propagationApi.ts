import { apiClient } from './api';

export interface PropagationRunSummary {
  train_number: string;
  train_name?: string | null;
  journey_date: string;
  data_source: string;
  total_nodes: number;
  observed_nodes: number;
  completeness_pct: number;
  last_retrieved_ist?: string | null;
}

export interface PropagationAudit {
  ml_training_supported: boolean;
  ml_status: string;
  historical_kaggle_dataset: {
    supported_for_propagation: boolean;
    reason: string;
  };
  live_railcore_observations: {
    total_unique_runs: number;
    unique_observed_runs: number;
    total_station_entries: number;
    observed_station_entries: number;
    stopping_observed_entries: number;
    directly_reported_entries: number;
    consecutive_observed_pairs: number;
    delay_increases: number;
    delay_decreases: number;
    delay_unchanged: number;
  };
  minimum_ml_requirements: {
    min_unique_observed_journeys: number;
    min_directly_reported_station_obs: number;
    current_observed_journeys: number;
    current_reported_obs: number;
  };
  limitations: string[];
}

export interface PropagationSummaryResponse {
  audit: PropagationAudit;
  runs: PropagationRunSummary[];
  network_summary: {
    node_count: number;
    edge_count: number;
    connected_components: number;
    shared_hub_count: number;
    graph_library?: string | null;
  };
  generated_at_ist: string;
}

export interface TimelinePoint {
  station_sequence: number;
  station_code: string;
  station_name?: string | null;
  distance_km?: number | null;
  is_stopping: boolean;
  is_observed: boolean;
  timing_basis?: string | null;
  scheduled_arrival?: string | null;
  observed_arrival?: string | null;
  scheduled_departure?: string | null;
  observed_departure?: string | null;
  delay_minutes?: number | null;
  previous_station_delay_minutes?: number | null;
  delay_change_minutes?: number | null;
  record_type: 'OBSERVED' | 'ESTIMATED_OR_FUTURE';
}

export interface TrainTimelineResponse {
  train_number: string;
  train_name?: string | null;
  journey_date: string;
  data_source: string;
  stopping_only: boolean;
  total_points: number;
  observed_points: number;
  completeness_pct: number;
  initial_observed_delay_min?: number | null;
  latest_observed_delay_min?: number | null;
  max_observed_delay_min?: number | null;
  min_observed_delay_min?: number | null;
  avg_observed_delay_min?: number | null;
  median_observed_delay_min?: number | null;
  delay_increases: number;
  delay_decreases: number;
  delay_unchanged: number;
  points: TimelinePoint[];
}

export interface StationImpactRow {
  station_code: string;
  station_name?: string | null;
  total_entries: number;
  observed_count: number;
  reported_basis_count: number;
  delay_increases: number;
  delay_decreases: number;
  delay_unchanged: number;
  avg_delay_minutes?: number | null;
  median_delay_minutes?: number | null;
  std_delay_minutes?: number | null;
  affected_journeys: number;
  data_completeness_pct: number;
}

export interface NetworkGraphResponse {
  available: boolean;
  graph_library?: string;
  node_count: number;
  edge_count: number;
  connected_components: number;
  shared_hub_count: number;
  shared_hubs: Array<{
    station_code: string;
    station_name: string;
    train_count: number;
    trains: string[];
    in_degree: number;
    out_degree: number;
    degree_centrality: number;
    avg_observed_delay?: number | null;
    downstream_reachable_count: number;
  }>;
  edges: Array<{
    from: string;
    to: string;
    trains: string[];
    distance_km?: number | null;
  }>;
  disclaimer?: string;
}

export interface PropagationModelsResponse {
  status: string;
  trainable: boolean;
  existing_six_models_preserved: boolean;
  models: Array<{
    model_key: string;
    model_name: string;
    version: string;
    status: string;
    target_definition: string;
    metrics: Record<string, any> | null;
    reason: string;
  }>;
}

export async function fetchPropagationSummary(): Promise<PropagationSummaryResponse> {
  const { data } = await apiClient.get<PropagationSummaryResponse>('/api/propagation/summary');
  return data;
}

export async function syncPropagationObservations(): Promise<any> {
  const { data } = await apiClient.post('/api/propagation/ingest');
  return data;
}

export async function fetchTrainTimeline(
  trainNumber: string,
  date?: string,
  stoppingOnly = false
): Promise<TrainTimelineResponse> {
  const { data } = await apiClient.get<TrainTimelineResponse>(
    `/api/propagation/trains/${trainNumber}/timeline`,
    { params: { ...(date ? { date } : {}), stopping_only: stoppingOnly } }
  );
  return data;
}

export async function fetchDownstreamImpact(trainNumber: string, date?: string): Promise<any> {
  const { data } = await apiClient.get(
    `/api/propagation/trains/${trainNumber}/downstream-impact`,
    { params: date ? { date } : undefined }
  );
  return data;
}

export async function fetchPropagationStations(observedOnly = true): Promise<{ count: number; stations: StationImpactRow[]; disclaimer: string }> {
  const { data } = await apiClient.get('/api/propagation/stations', {
    params: { observed_only: observedOnly, limit: 100 },
  });
  return data;
}

export async function fetchPropagationNetworkGraph(): Promise<NetworkGraphResponse> {
  const { data } = await apiClient.get<NetworkGraphResponse>('/api/propagation/network');
  return data;
}

export async function fetchPropagationModels(): Promise<PropagationModelsResponse> {
  const { data } = await apiClient.get<PropagationModelsResponse>('/api/propagation/models/status');
  return data;
}

export interface PropagationSuitabilityResponse {
  lifecycle_state: string;
  eligible_for_training: boolean;
  total_unique_journeys: number;
  valid_observed_journeys: number;
  total_station_observations: number;
  valid_reported_timings: number;
  missing_station_timestamps: number;
  duplicate_observations_skipped: number;
  incomplete_journeys: number;
  data_freshness: {
    status: string;
    latest_retrieved_at_ist?: string | null;
    age_seconds?: number | null;
  };
  eligible_training_records: number;
  remaining_data_requirements: {
    min_unique_observed_journeys: number;
    current_observed_journeys: number;
    remaining_journeys: number;
    min_directly_reported_observations: number;
    current_reported_observations: number;
    remaining_reported_observations: number;
  };
  blockers: string[];
  checked_at_ist: string;
}

export interface CollectionStatusResponse {
  provider_configured: boolean;
  provider_key: string;
  default_watchlist: string[];
  total_attempts: number;
  successful_collections: number;
  latest_credits_remaining?: number | null;
  last_successful_collection_ist?: string | null;
  recent_logs: Array<{
    id: number;
    train_number: string;
    journey_date: string;
    provider: string;
    request_id?: string | null;
    credits_remaining?: number | null;
    total_stations: number;
    observed_stations: number;
    reported_stations: number;
    status: string;
    error_message?: string | null;
    collected_at_ist?: string | null;
  }>;
}

export async function fetchPropagationSuitability(): Promise<PropagationSuitabilityResponse> {
  const { data } = await apiClient.get<PropagationSuitabilityResponse>('/api/propagation/suitability');
  return data;
}

export async function fetchCollectionStatus(): Promise<CollectionStatusResponse> {
  const { data } = await apiClient.get<CollectionStatusResponse>('/api/propagation/collection/status');
  return data;
}

export async function runObservationCollection(payload: {
  train_numbers?: string[];
  journey_date?: string;
  max_requests?: number;
  reserve_credits?: number;
}): Promise<any> {
  const { data } = await apiClient.post('/api/propagation/collection/run', payload);
  return data;
}

export async function fetchImportHistory(): Promise<{ count: number; imports: any[] }> {
  const { data } = await apiClient.get('/api/propagation/imports');
  return data;
}

export async function uploadPropagationImportFile(file: File): Promise<any> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await apiClient.post('/api/propagation/import', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data;
}

export async function downloadPropagationPdf(trainNumber = '12951'): Promise<string> {
  const filename = 'RailAI_Delay_Propagation_Report.pdf';
  const res = await apiClient.post<Blob>(
    '/api/propagation/report/generate',
    {},
    { params: { train: trainNumber }, responseType: 'blob', timeout: 60000 }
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
