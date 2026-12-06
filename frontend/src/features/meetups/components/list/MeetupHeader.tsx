'use client';

import { Users } from 'lucide-react';
import { useConvention } from '@/features/conventions/data/api';
import { isMeetupMutationLocked } from '@/features/conventions/utils/dates';
import { BackLink, ConventionPageHeader } from '@/shared/components/ui';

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

      <ConventionPageHeader
        icon={<Users className="text-accent dark:text-accent-soft h-6 w-6 shrink-0" />}
        title="Meetups"
        description={
          <>
            Community &amp; official meetups, fan photoshoots, and group gatherings at{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">{displayName}</span>.
          </>
        }
        createHref={`/conventions/${conventionSlug}/meetups/new`}
        createLabel="Post a Meetup"
        createMobileLabel="Post"
        disabledReason={
          isLocked
            ? 'Meetups cannot be added more than one week after the convention has ended'
            : undefined
        }
      />
    </div>
  );
}
