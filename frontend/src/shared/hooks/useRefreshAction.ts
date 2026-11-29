'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefreshStatus } from '@/shared/components/ui';

export interface UseRefreshActionOptions {
  minDelayMs?: number;
  successDurationMs?: number;
}

/**
 * Manages the idle -> refreshing -> success state machine for RefreshButton
 * with automatic unmount timer cleanup.
 */
export function useRefreshAction(
  refreshFn: () => Promise<unknown>,
  { minDelayMs = 800, successDurationMs = 1200 }: UseRefreshActionOptions = {}
) {
  const [refreshStatus, setRefreshStatus] = useState<RefreshStatus>('idle');
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const triggerRefresh = useCallback(async () => {
    if (refreshStatus !== 'idle') return;
    setRefreshStatus('refreshing');
    try {
      const minDelay = new Promise((resolve) => setTimeout(resolve, minDelayMs));
      await Promise.all([refreshFn(), minDelay]);
      setRefreshStatus('success');
      timeoutRef.current = setTimeout(() => {
        setRefreshStatus('idle');
      }, successDurationMs);
    } catch {
      setRefreshStatus('idle');
    }
  }, [refreshStatus, refreshFn, minDelayMs, successDurationMs]);

  return { refreshStatus, triggerRefresh };
}
