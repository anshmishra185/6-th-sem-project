import { apiClient } from './api';

export async function getAnalyticsOverview() {
  const { data } = await apiClient.get('/api/analytics/overview');
  return data;
}

export async function getAnalyticsMonthly() {
  const { data } = await apiClient.get('/api/analytics/monthly');
  return data;
}

export async function getAnalyticsDelayDistribution() {
  const { data } = await apiClient.get('/api/analytics/delay-distribution');
  return data;
}

export async function getAnalyticsTrainPerformance() {
  const { data } = await apiClient.get('/api/analytics/train-performance');
  return data;
}

export async function getAnalyticsStationPerformance() {
  const { data } = await apiClient.get('/api/analytics/station-performance');
  return data;
}

export async function getAnalyticsTimePatterns() {
  const { data } = await apiClient.get('/api/analytics/time-patterns');
  return data;
}
