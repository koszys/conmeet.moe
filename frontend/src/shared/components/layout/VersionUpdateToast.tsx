'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/shared/components/ui';

const POLL_INTERVAL_MS = 5 * 60 * 1000;
const FOCUS_THROTTLE_MS = 60 * 1000;

export function VersionUpdateToast({ initialVersion }: { initialVersion: string }) {
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const lastCheckRef = useRef<number>(0);

  const checkVersion = useCallback(async () => {
    if (!initialVersion || initialVersion === 'dev') return;

    const now = Date.now();
    if (now - lastCheckRef.current < FOCUS_THROTTLE_MS) return;
    lastCheckRef.current = now;

    try {
      const res = await fetch('/api/version', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: string };
      if (data.version && data.version !== 'dev' && data.version !== initialVersion) {
        setAvailableVersion(data.version);
      }
    } catch {
      // Ignore transient network errors during background version checks
    }
  }, [initialVersion]);

  useEffect(() => {
    if (!initialVersion || initialVersion === 'dev') return;

    const intervalId = window.setInterval(() => {
      void checkVersion();
    }, POLL_INTERVAL_MS);

    const handleFocus = () => {
      void checkVersion();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void checkVersion();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [checkVersion, initialVersion]);

  if (!availableVersion) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-ink fixed inset-x-4 bottom-4 z-[60] flex items-center justify-between gap-3 border-2 bg-white p-3.5 shadow-[4px_4px_0_var(--ink)] sm:inset-x-auto sm:left-4 sm:max-w-sm dark:bg-[#2a2d30]"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="border-ink bg-accent-pop/15 text-accent-pop flex h-8 w-8 shrink-0 items-center justify-center border-2">
          <RefreshCw className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-zinc-50">
            New version available
          </p>
        </div>
      </div>

      <Button variant="primary" size="sm" onClick={() => window.location.reload()}>
        Update
      </Button>
    </div>
  );
}
