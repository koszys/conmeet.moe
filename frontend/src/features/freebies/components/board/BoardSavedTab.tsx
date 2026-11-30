'use client';

import { Check, CheckSquare } from 'lucide-react';
import { ScrollableCardGrid } from '@/shared/components/ui';
import { FreebieCard } from './FreebieCard';
import { BoardSectionHeader } from './BoardSectionHeader';
import { FreebieEmptyState } from './FreebieEmptyState';
import type { FreebieBoardState } from './types';

interface BoardSavedTabProps {
  state: FreebieBoardState;
}

export function BoardSavedTab({ state }: BoardSavedTabProps) {
  const {
    counts,
    isFiltered,
    handleClearFilters,
    setActiveTab,
    unclaimedSaved,
    claimedSaved,
    isToClaimCollapsed,
    setIsToClaimCollapsed,
    isClaimedCollapsed,
    setIsClaimedCollapsed,
    isCardCondensed,
    handleToggleCardCondensed,
  } = state;

  if (counts.saved === 0) {
    return (
      <FreebieEmptyState
        tab="saved"
        isFiltered={isFiltered}
        onClearFilters={handleClearFilters}
        onBrowseAll={() => setActiveTab('all')}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Section 1: To Claim */}
      <div className="space-y-4">
        <BoardSectionHeader
          title="To Claim"
          count={unclaimedSaved.length}
          icon={CheckSquare}
          isCollapsed={isToClaimCollapsed}
          onToggle={() => setIsToClaimCollapsed((prev) => !prev)}
        />

        {!isToClaimCollapsed &&
          (unclaimedSaved.length > 0 ? (
            <ScrollableCardGrid
              count={unclaimedSaved.length}
              desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
              fallbackGridClasses="items-start gap-4 min-[550px]:grid-cols-2 sm:gap-5 xl:grid-cols-3 @min-[880px]:grid-cols-3"
            >
              {unclaimedSaved.map((freebie) => (
                <FreebieCard
                  key={freebie.id}
                  freebie={freebie}
                  condensed={isCardCondensed(freebie.id)}
                  onToggleCondensed={() => handleToggleCardCondensed(freebie.id)}
                  onOpenDetail={() => state.setSelectedFreebieId(freebie.id)}
                  onEdit={(f) => state.setEditingFreebie(f)}
                  onDelete={(f) => state.setDeletingFreebie(f)}
                />
              ))}
            </ScrollableCardGrid>
          ) : isFiltered ? (
            <div className="border-ink border-2 border-dashed bg-zinc-50/70 p-5 text-center dark:bg-zinc-900/50">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                No unclaimed freebies match your search or vendor filter.
              </p>
            </div>
          ) : (
            <div className="border-ink border-2 border-dashed bg-zinc-50/70 p-6 text-center dark:bg-zinc-900/50">
              <div className="border-ink bg-accent mx-auto flex h-9 w-9 items-center justify-center border-2 text-white shadow-[2px_2px_0_var(--ink)] dark:text-zinc-950">
                <Check className="h-5 w-5 stroke-3" />
              </div>
              <p className="mt-2 text-xs font-bold text-zinc-800 sm:text-sm dark:text-zinc-200">
                All caught up! You&apos;ve claimed all of your saved freebies.
              </p>
            </div>
          ))}
      </div>

      {/* Section 2: Claimed */}
      {claimedSaved.length > 0 && (
        <div className="space-y-4 pt-2">
          <BoardSectionHeader
            title="Claimed"
            count={claimedSaved.length}
            icon={Check}
            iconClassName="text-accent h-4 w-4 stroke-3"
            isCollapsed={isClaimedCollapsed}
            onToggle={() => setIsClaimedCollapsed((prev) => !prev)}
          />

          {!isClaimedCollapsed && (
            <ScrollableCardGrid
              count={claimedSaved.length}
              desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
              fallbackGridClasses="items-start gap-4 min-[550px]:grid-cols-2 sm:gap-5 xl:grid-cols-3 @min-[880px]:grid-cols-3"
            >
              {claimedSaved.map((freebie) => (
                <FreebieCard
                  key={freebie.id}
                  freebie={freebie}
                  condensed={isCardCondensed(freebie.id)}
                  onToggleCondensed={() => handleToggleCardCondensed(freebie.id)}
                  onOpenDetail={() => state.setSelectedFreebieId(freebie.id)}
                  onEdit={(f) => state.setEditingFreebie(f)}
                  onDelete={(f) => state.setDeletingFreebie(f)}
                />
              ))}
            </ScrollableCardGrid>
          )}
        </div>
      )}
    </div>
  );
}
