'use client';

import Link from 'next/link';
import { Plus, Users } from 'lucide-react';
import { useConvention } from '@/features/conventions/data/api';
import { isMeetupMutationLocked } from '@/features/conventions/utils/dates';
import { BackLink, CONBLOCK_PRIMARY, CopyLinkButton } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';

interface MeetupHeaderProps {
  conventionSlug: string;
  conventionName?: string;
}

export function MeetupHeader({ conventionSlug, conventionName }: MeetupHeaderProps) {
  const { data: convention } = useConvention(conventionSlug);
  const isLocked = isMeetupMutationLocked(convention);
  const displayName =
    conventionName ||
    convention?.name ||
    conventionSlug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

  return (
    <div className="space-y-6">
      <BackLink href={`/conventions/${conventionSlug}`}>Back to {displayName} Overview</BackLink>

      <div className="border-ink @container border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Users className="text-accent dark:text-accent-soft h-6 w-6 shrink-0" />
              <h1 className="font-display text-2xl tracking-wider uppercase sm:text-3xl">
                Meetups
              </h1>
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              Community &amp; official meetups, fan photoshoots, and group gatherings at{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">{displayName}</span>.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <CopyLinkButton variant="responsive" />
            {isLocked ? (
              <button
                type="button"
                disabled
                title="Meetups cannot be added more than one week after the convention has ended"
                aria-label="Meetups cannot be added more than one week after the convention has ended"
                className={cn(
                  CONBLOCK_PRIMARY,
                  'inline-flex h-10 cursor-not-allowed items-center justify-center gap-1.5 px-3 text-xs font-bold whitespace-nowrap uppercase opacity-50 hover:translate-x-0 hover:translate-y-0 hover:shadow-[2px_2px_0_var(--ink)] @min-[680px]:gap-2 @min-[680px]:px-5'
                )}
              >
                <Plus className="h-4 w-4 shrink-0 stroke-3" />
                <span className="hidden @min-[680px]:inline">Post a Meetup</span>
                <span className="@min-[680px]:hidden">Post</span>
              </button>
            ) : (
              <Link
                href={`/conventions/${conventionSlug}/meetups/new`}
                title="Post a Meetup"
                aria-label="Post a Meetup"
                className={cn(
                  CONBLOCK_PRIMARY,
                  'inline-flex h-10 items-center justify-center gap-1.5 px-3 text-xs font-bold whitespace-nowrap uppercase @min-[680px]:gap-2 @min-[680px]:px-5'
                )}
              >
                <Plus className="h-4 w-4 shrink-0 stroke-3" />
                <span className="hidden @min-[680px]:inline">Post a Meetup</span>
                <span className="@min-[680px]:hidden">Post</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
