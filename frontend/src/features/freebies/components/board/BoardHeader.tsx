'use client';

import { Gift } from 'lucide-react';
import { useConvention } from '@/features/conventions/data/api';
import { isFreebieMutationLocked } from '@/features/conventions/utils/dates';
import { BackLink, ConventionPageHeader } from '@/shared/components/ui';

interface BoardHeaderProps {
  conventionSlug: string;
  conventionName?: string;
}

export function BoardHeader({ conventionSlug, conventionName }: BoardHeaderProps) {
  const { data: convention } = useConvention(conventionSlug);
  const isLocked = isFreebieMutationLocked(convention);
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
        icon={<Gift className="text-accent dark:text-accent-soft h-6 w-6 shrink-0" />}
        title="Freebies"
        description={
          <>
            Community-tracked freebies given away from vendors at{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">{displayName}</span>.
          </>
        }
        createHref={`/conventions/${conventionSlug}/freebies/new`}
        createLabel="Post a Freebie"
        createMobileLabel="Post"
        disabledReason={
          isLocked ? 'Freebies cannot be added after the convention has ended' : undefined
        }
      />
    </div>
  );
}
