'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import { Button } from '@/shared/components/ui';

const CONTACT_EMAIL = 'contact@conmeet.moe';

export function DirectEmailCard() {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard errors
    }
  }

  return (
    <div className="border-ink mb-6 flex flex-col justify-between gap-4 border-2 bg-white p-5 shadow-[4px_4px_0_var(--ink)] sm:flex-row sm:items-center sm:p-6 dark:bg-zinc-900">
      <div className="flex items-start gap-3.5">
        <div className="border-ink bg-accent/15 flex h-10 w-10 shrink-0 items-center justify-center border-2 text-teal-700 dark:text-teal-300">
          <Mail className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-xs font-bold tracking-wider uppercase">Direct Email</h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
            Prefer email? Reach us directly at{' '}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="text-accent hover:text-accent-pop font-mono font-bold underline underline-offset-2 transition-colors"
            >
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleCopy}
        className="shrink-0 self-start sm:self-center"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Email</span>
          </>
        )}
      </Button>
    </div>
  );
}
