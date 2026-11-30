'use client';

import { Bookmark, Gift } from 'lucide-react';
import { ScrollableCardGrid } from '@/shared/components/ui';
import { FreebieCard } from './FreebieCard';
import { BoardSectionHeader } from './BoardSectionHeader';
import { FreebieEmptyState } from './FreebieEmptyState';
import type { FreebieBoardState } from './types';

interface BoardAllTabProps {
  state: FreebieBoardState;
  conventionSlug: string;
}

export function BoardAllTab({ state, conventionSlug }: BoardAllTabProps) {
  const {
    allDrops,
    unsavedDrops,
    savedDrops,
    isFiltered,
    handleClearFilters,
    isCardCondensed,
    handleToggleCardCondensed,
    isAvailableCollapsed,
    setIsAvailableCollapsed,
    isSavedCollapsed,
    setIsSavedCollapsed,
  } = state;

  if (allDrops.length === 0) {
    return (
      <FreebieEmptyState
        tab="all"
        isFiltered={isFiltered}
        onClearFilters={handleClearFilters}
        conventionSlug={conventionSlug}
        hasSaved={savedDrops.length > 0 || state.counts.saved > 0}
        onViewSaved={() => state.setActiveTab('saved')}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Unsaved drops (Top) */}
      <section className="space-y-4">
        <BoardSectionHeader
          title="Available to Claim"
          count={unsavedDrops.length}
          icon={Gift}
          isCollapsed={isAvailableCollapsed}
          onToggle={() => setIsAvailableCollapsed((prev) => !prev)}
        />

        {!isAvailableCollapsed &&
          (unsavedDrops.length > 0 ? (
            <ScrollableCardGrid
              count={unsavedDrops.length}
              desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
              fallbackGridClasses="items-start gap-4 min-[550px]:grid-cols-2 sm:gap-5 xl:grid-cols-3 @min-[880px]:grid-cols-3"
            >
              {unsavedDrops.map((freebie) => (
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
          ) : (
            <div className="border-ink border-2 border-dashed bg-zinc-50/70 p-6 text-center dark:bg-zinc-900/50">
              <div className="border-ink mx-auto flex h-9 w-9 items-center justify-center border-2 bg-zinc-100 text-zinc-800 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800 dark:text-zinc-200">
                <Bookmark className="h-4 w-4" />
              </div>
              <p className="mt-2 text-xs font-bold text-zinc-700 uppercase dark:text-zinc-200">
                All freebies saved/claimed!
              </p>
            </div>
          ))}
      </section>

      {/* Saved drops (Bottom) */}
      {savedDrops.length > 0 && (
        <section className="space-y-4 pt-2">
          <BoardSectionHeader
            title="Saved to Your List"
            count={savedDrops.length}
            icon={Bookmark}
            isCollapsed={isSavedCollapsed}
            onToggle={() => setIsSavedCollapsed((prev) => !prev)}
          />

          {!isSavedCollapsed && (
            <ScrollableCardGrid
              count={savedDrops.length}
              desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
              fallbackGridClasses="items-start gap-4 min-[550px]:grid-cols-2 sm:gap-5 xl:grid-cols-3 @min-[880px]:grid-cols-3"
            >
              {savedDrops.map((freebie) => (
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
        </section>
      )}
    </div>
  );
}
