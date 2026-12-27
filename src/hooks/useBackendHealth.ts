import { useCallback, useEffect, useState } from 'react';
import { checkBackendHealth } from '../services/api';
import type { HealthResponse } from '../types';

export function useBackendHealth() {
  const [health, setHealth] = useState<HealthResponse>({
    status: 'unavailable',
    timestamp: new Date().toISOString(),
  });
  const [checking, setChecking] = useState<boolean>(true);

  const refresh = useCallback(async () => {
    setChecking(true);
    const res = await checkBackendHealth();
    setHealth(res);
    setChecking(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { health, checking, refresh, isOnline: health.status === 'ok' };
}
