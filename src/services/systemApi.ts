import { apiClient } from './api';

export async function getSystemHealth() {
  const { data } = await apiClient.get('/api/health');
  return data;
}

export async function getSystemStatus() {
  const { data } = await apiClient.get('/api/system/status');
  return data;
}

export async function getSystemInfo() {
  const { data } = await apiClient.get('/api/system/info');
  return data;
}

export async function getSystemDatasetStatus() {
  const { data } = await apiClient.get('/api/system/dataset-status');
  return data;
}

export async function getModelStatus() {
  const { data } = await apiClient.get('/api/models/status');
  return data;
}

export async function getExplainabilityStatus() {
  const { data } = await apiClient.get('/api/explainability/status');
  return data;
}

export async function getReliabilityStatus() {
  const { data } = await apiClient.get('/api/reliability/status');
  return data;
}
