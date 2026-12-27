import { apiClient } from './api';

export interface DatasetSearchPayload {
  split?: 'train' | 'test';
  query?: string;
  train_number?: string;
  train_type?: string;
  zone_abbr?: string;
  season?: string;
  is_delayed?: 0 | 1;
  min_delay_minutes?: number;
  max_delay_minutes?: number;
  year?: number;
  month?: number;
  source_station_category?: string;
  destination_station_category?: string;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
}

export async function getDatasetInfo() {
  const { data } = await apiClient.get('/api/dataset/info');
  return data;
}

export async function getDatasetSchema() {
  const { data } = await apiClient.get('/api/dataset/schema');
  return data;
}

export async function getDatasetColumns() {
  const { data } = await apiClient.get('/api/dataset/columns');
  return data;
}

export async function getDatasetSummary() {
  const { data } = await apiClient.get('/api/dataset/summary');
  return data;
}

export async function getDatasetMissingValues() {
  const { data } = await apiClient.get('/api/dataset/missing-values');
  return data;
}

export async function getDatasetRecords(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/dataset/records', { params });
  return data;
}

export async function getDatasetRecordById(recordId: string, split: 'train' | 'test' = 'train') {
  const { data } = await apiClient.get(`/api/dataset/records/${encodeURIComponent(recordId)}`, {
    params: { split },
  });
  return data;
}

export async function searchDataset(payload: DatasetSearchPayload) {
  const { data } = await apiClient.post('/api/dataset/search', payload);
  return data;
}
