'use client';

import { RotateCw } from 'lucide-react';
import { useConvention } from '@/features/conventions/data/api';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MikuLoader } from '@/shared/components/miku';
import { BackLink, EmptyState, Pagination } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';
import { useFreebieSettings } from '../../api';
import { useFreebieBoardState } from './useFreebieBoardState';
import { BoardHeader } from './BoardHeader';
import { BoardFilterBar } from './BoardFilterBar';
import { BoardAllTab } from './BoardAllTab';
import { BoardSavedTab } from './BoardSavedTab';
import { BoardUploadedTab } from './BoardUploadedTab';
import { FreebieDetailModal, DeleteFreebieModal } from '../modals';

export interface FreebieBoardProps {
  conventionSlug: string;
  conventionName?: string;
}

export function FreebieBoard({ conventionSlug, conventionName }: FreebieBoardProps) {
  const { data: convention } = useConvention(conventionSlug);
  const { data: freebieSettings } = useFreebieSettings();
  const isFreebiesUnmounted =
    Boolean(convention?.unmount_freebies) || Boolean(freebieSettings?.unmount_all_freebies);
  const resolvedName = conventionName || convention?.name;
  const router = useRouter();
  const state = useFreebieBoardState(conventionSlug);

  useEffect(() => {
    if (state.editingFreebie) {
      const target = state.editingFreebie;
      state.setEditingFreebie(null);
      router.push(`/conventions/${conventionSlug}/freebies/${target.id}/edit`);
    }
  }, [state.editingFreebie, conventionSlug, router, state]);

  if (state.isLoading) {
    return (
      <div className="flex min-h-[50vh] w-full flex-col items-center justify-center py-12">
        <MikuLoader message="Scanning for freebies..." size="lg" />
      </div>
    );
  }

  if (isFreebiesUnmounted) {
    return (
      <div className="@container space-y-6">
        <div className="border-ink border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
          <div className="mb-4">
            <BackLink href={`/conventions/${conventionSlug}`}>
              Back to {resolvedName || 'Convention'}
            </BackLink>
          </div>
          <EmptyState
            mascot
            title="Freebies Board Unavailable"
            description="The freebies board is currently disabled for this convention."
            action={<BackLink href={`/conventions/${conventionSlug}`}>Back to Convention</BackLink>}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="@container space-y-6">
      <BoardHeader conventionSlug={conventionSlug} conventionName={resolvedName} />
      <BoardFilterBar state={state} />

      {state.isError ? (
        <div className="border-ink border-2 border-dashed bg-rose-50 p-8 text-center dark:bg-rose-950/20">
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
            Failed to load freebies. Please refresh or check connection.
          </p>
          <button
            type="button"
            onClick={() => state.refreshBoard()}
            disabled={state.refreshStatus !== 'idle'}
            className="border-ink bg-accent mt-3 inline-flex cursor-pointer items-center gap-1.5 border-2 px-3 py-1.5 text-xs font-bold text-white uppercase shadow-[2px_2px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-950"
          >
            <RotateCw
              className={cn('h-3.5 w-3.5', state.refreshStatus === 'refreshing' && 'animate-spin')}
            />
            <span>{state.refreshStatus === 'refreshing' ? 'Syncing…' : 'Try Refreshing'}</span>
          </button>
        </div>
      ) : state.activeTab === 'all' ? (
        <BoardAllTab state={state} conventionSlug={conventionSlug} />
      ) : state.activeTab === 'uploaded' ? (
        <BoardUploadedTab state={state} conventionSlug={conventionSlug} />
      ) : (
        <BoardSavedTab state={state} />
      )}

      {!state.isError && state.totalPages > 1 && (
        <div className="mt-8 flex justify-center">
          <Pagination
            currentPage={state.page}
            totalPages={state.totalPages}
            onPageChange={state.setPage}
          />
        </div>
      )}

      {state.selectedFreebie && (
        <FreebieDetailModal
          freebie={state.selectedFreebie}
          isOpen={Boolean(state.selectedFreebie)}
          onClose={state.handleCloseDetail}
        />
      )}

      {state.deletingFreebie && (
        <DeleteFreebieModal
          freebie={state.deletingFreebie}
          isOpen={Boolean(state.deletingFreebie)}
          onClose={() => state.setDeletingFreebie(null)}
        />
      )}
    </div>
  );
}
