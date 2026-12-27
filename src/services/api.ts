import axios, { AxiosError } from 'axios';
import type { HealthResponse } from '../types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 6000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface ApiErrorInfo {
  message: string;
  isNetworkError: boolean;
  status?: number;
}

export function extractApiError(error: unknown): ApiErrorInfo {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string; message?: string }>;
    if (!axiosErr.response) {
      return {
        message: `Backend API is unreachable at ${API_BASE_URL}. Ensure FastAPI is running and CORS is enabled.`,
        isNetworkError: true,
      };
    }
    return {
      message:
        axiosErr.response.data?.detail ||
        axiosErr.response.data?.message ||
        `Request failed with HTTP ${axiosErr.response.status}.`,
      isNetworkError: false,
      status: axiosErr.response.status,
    };
  }
  return {
    message: error instanceof Error ? error.message : 'An unexpected error occurred.',
    isNetworkError: false,
  };
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  try {
    const res = await apiClient.get<HealthResponse>('/api/health', { timeout: 3000 });
    return {
      ...res.data,
      status: res.data.status || 'ok',
      timestamp: res.data.timestamp || new Date().toISOString(),
    };
  } catch {
    return {
      status: 'unavailable',
      timestamp: new Date().toISOString(),
    };
  }
}
