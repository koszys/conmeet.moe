'use client';

import { ScrollableCardGrid } from '@/shared/components/ui';
import { FreebieCard } from './FreebieCard';
import { FreebieEmptyState } from './FreebieEmptyState';
import type { FreebieBoardState } from './types';

interface BoardUploadedTabProps {
  state: FreebieBoardState;
  conventionSlug: string;
}

export function BoardUploadedTab({ state, conventionSlug }: BoardUploadedTabProps) {
  const {
    uploadedDrops,
    isFiltered,
    handleClearFilters,
    isCardCondensed,
    handleToggleCardCondensed,
  } = state;

  if (uploadedDrops.length === 0) {
    return (
      <FreebieEmptyState
        tab="uploaded"
        isFiltered={isFiltered}
        onClearFilters={handleClearFilters}
        conventionSlug={conventionSlug}
      />
    );
  }

  return (
    <ScrollableCardGrid
      count={uploadedDrops.length}
      desktopColsClass="xl:grid-cols-3 @min-[880px]:grid-cols-3"
      fallbackGridClasses="items-start gap-4 min-[550px]:grid-cols-2 sm:gap-5 xl:grid-cols-3 @min-[880px]:grid-cols-3"
    >
      {uploadedDrops.map((freebie) => (
        <FreebieCard
          key={freebie.id}
          freebie={freebie}
          condensed={isCardCondensed(freebie.id)}
          onToggleCondensed={() => handleToggleCardCondensed(freebie.id)}
          canManage
          onOpenDetail={() => state.setSelectedFreebieId(freebie.id)}
          onEdit={(f) => state.setEditingFreebie(f)}
          onDelete={(f) => state.setDeletingFreebie(f)}
        />
      ))}
    </ScrollableCardGrid>
  );
}
