import { apiClient } from './api';

export async function listStationCategories(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/stations', { params });
  return data;
}

export async function getStationCategory(stationId: string) {
  const { data } = await apiClient.get(`/api/stations/${encodeURIComponent(stationId)}`);
  return data;
}

export async function searchStationCategories(params: Record<string, unknown> = {}) {
  const { data } = await apiClient.get('/api/stations/search', { params });
  return data;
}

export async function getStationCategoryHistory(stationId: string, limit = 50) {
  const { data } = await apiClient.get(`/api/stations/history/${encodeURIComponent(stationId)}`, {
    params: { limit },
  });
  return data;
}
