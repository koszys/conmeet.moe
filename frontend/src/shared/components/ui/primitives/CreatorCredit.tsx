'use client';

import { User } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export interface CreatorCreditProps {
  name?: string | null;
  fallback?: string;
  prefix?: string;
  showAtPrefix?: boolean;
  size?: 'xs' | 'sm';
  show?: boolean;
  className?: string;
}

/**
 * Reusable creator attribution line (e.g. "Posted by @username" or "Photos by @username").
 */
export function CreatorCredit({
  name,
  fallback = 'Attendee',
  prefix = 'Posted by',
  showAtPrefix = true,
  size = 'xs',
  show = true,
  className,
}: CreatorCreditProps) {
  if (!show) return null;

  const displayName = name || fallback;

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 text-zinc-500 dark:text-zinc-300',
        size === 'xs' ? 'text-[11px]' : 'text-xs font-semibold',
        className
      )}
    >
      <User
        className={cn(
          'shrink-0 text-zinc-500 dark:text-zinc-400',
          size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'
        )}
      />
      <span className="truncate">
        {prefix ? `${prefix} ` : ''}
        <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
          {showAtPrefix ? `@${displayName}` : displayName}
        </strong>
      </span>
    </div>
  );
}
