'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { CONBLOCK_PRIMARY, CopyLinkButton } from '../actions';
import { cn } from '@/shared/lib/utils';

export interface ConventionPageHeaderProps {
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
  createHref?: string;
  createLabel?: string;
  createMobileLabel?: string;
  disabledReason?: string;
  actions?: ReactNode;
  className?: string;
}

export function ConventionPageHeader({
  icon,
  title,
  description,
  createHref,
  createLabel,
  createMobileLabel = 'Add',
  disabledReason,
  actions,
  className,
}: ConventionPageHeaderProps) {
  return (
    <div
      className={cn(
        'border-ink @container border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900',
        className
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            {icon}
            <h1 className="font-display text-2xl tracking-wider uppercase sm:text-3xl">{title}</h1>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">{description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <CopyLinkButton variant="responsive" />
          {actions}
          {createHref && createLabel ? (
            disabledReason ? (
              <button
                type="button"
                disabled
                title={disabledReason}
                aria-label={disabledReason}
                className={cn(
                  CONBLOCK_PRIMARY,
                  'inline-flex h-10 cursor-not-allowed items-center justify-center gap-1.5 px-3 text-xs font-bold whitespace-nowrap uppercase opacity-50 hover:translate-x-0 hover:translate-y-0 hover:shadow-[2px_2px_0_var(--ink)] @min-[680px]:gap-2 @min-[680px]:px-5'
                )}
              >
                <Plus className="h-4 w-4 shrink-0 stroke-3" />
                <span className="hidden @min-[680px]:inline">{createLabel}</span>
                <span className="@min-[680px]:hidden">{createMobileLabel}</span>
              </button>
            ) : (
              <Link
                href={createHref}
                title={createLabel}
                aria-label={createLabel}
                className={cn(
                  CONBLOCK_PRIMARY,
                  'inline-flex h-10 items-center justify-center gap-1.5 px-3 text-xs font-bold whitespace-nowrap uppercase @min-[680px]:gap-2 @min-[680px]:px-5'
                )}
              >
                <Plus className="h-4 w-4 shrink-0 stroke-3" />
                <span className="hidden @min-[680px]:inline">{createLabel}</span>
                <span className="@min-[680px]:hidden">{createMobileLabel}</span>
              </Link>
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
