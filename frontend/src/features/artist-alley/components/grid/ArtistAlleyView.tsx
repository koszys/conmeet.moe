'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Palette, Plus, Search } from 'lucide-react';
import { MikuLoader } from '@/shared/components/miku';
import {
  BackLink,
  ClearFiltersButton,
  CONBLOCK_PRIMARY,
  CopyLinkButton,
  EmptyState,
  FilterTab,
  RefreshButton,
  TextInput,
  type RefreshStatus,
} from '@/shared/components/ui';
import { useHorizontalScrollAffordance } from '@/shared/hooks';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { cn } from '@/shared/lib/utils';
import { useAuth } from '@/features/auth';
import { useConvention } from '@/features/conventions/data/api';
import { artistKeys, useArtistAlleySettings, useConventionArtists } from '../../api';
import { ARTIST_TAGS, type ArtistTabOption } from '../../types';
import { ArtistCard } from './ArtistCard';
import { ArtistCardSkeleton } from './ArtistCardSkeleton';

export interface ArtistAlleyViewProps {
  conventionSlug: string;
}

export function ArtistAlleyView({ conventionSlug }: ArtistAlleyViewProps) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ArtistTabOption>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [refreshStatus, setRefreshStatus] = useState<RefreshStatus>('idle');
  const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { data: convention, isLoading: isConLoading } = useConvention(conventionSlug);
  const { data: settings } = useArtistAlleySettings();
  const isUnmounted =
    Boolean(convention?.unmount_artist_alley) || Boolean(settings?.unmount_all_artist_alley);

  const {
    data: artists,
    isLoading: isArtistsLoading,
    refetch: refetchArtists,
  } = useConventionArtists(conventionSlug, {
    q: searchQuery.trim() || undefined,
    tag: selectedTag || undefined,
    tab: !user && activeTab === 'saved' ? 'all' : activeTab,
  });

  const { isGuestSaved } = useGuestSaves();

  const displayedArtists = useMemo(() => {
    if (!artists) return [];
    if (!user && activeTab === 'saved') {
      return artists.filter((a) => isGuestSaved('artists', a.id));
    }
    return artists;
  }, [artists, user, activeTab, isGuestSaved]);

  async function handleRefresh() {
    if (refreshStatus !== 'idle') return;
    setRefreshStatus('refreshing');
    try {
      const minDelay = new Promise((resolve) => setTimeout(resolve, 800));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: artistKeys.all }),
        refetchArtists(),
        minDelay,
      ]);
      setRefreshStatus('success');
      refreshTimeoutRef.current = setTimeout(() => {
        setRefreshStatus('idle');
      }, 1200);
    } catch {
      setRefreshStatus('idle');
    }
  }

  useEffect(() => {
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);

  const {
    ref: tagsRef,
    maskStyle: tagsMaskStyle,
    checkScroll: checkTagsScroll,
  } = useHorizontalScrollAffordance({ fadeWidth: 28 });

  useEffect(() => {
    checkTagsScroll();
  }, [artists, selectedTag, checkTagsScroll]);

  const conventionHref = `/conventions/${conventionSlug}`;
  const createHref = `/conventions/${conventionSlug}/artist-alley/new`;
  const hasFilters = Boolean(searchQuery.trim() || selectedTag);

  if (isConLoading || (isArtistsLoading && !artists)) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center py-16">
        <MikuLoader message="Loading Artist Alley..." size="lg" />
      </div>
    );
  }

  if (isUnmounted) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="border-ink border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
          <div className="mb-4">
            <BackLink href={conventionHref}>Back to {convention?.name || 'Convention'}</BackLink>
          </div>
          <EmptyState
            title="Artist Alley Unavailable"
            description="Artist Alley is currently disabled for this convention."
          />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Header Card */}
      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
        <div className="mb-3">
          <BackLink href={conventionHref}>Back to {convention?.name || 'Convention'}</BackLink>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <Palette className="text-accent dark:text-accent-soft h-6 w-6 shrink-0" />
              <h1 className="font-display text-2xl tracking-wider uppercase sm:text-3xl">
                Artist Alley
              </h1>
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              Browse artist booths, merch previews, and table numbers at{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {convention?.name || conventionSlug}
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CopyLinkButton label="Share" />
            <RefreshButton status={refreshStatus} onRefresh={handleRefresh} />
            <Link
              href={createHref}
              className={cn(
                CONBLOCK_PRIMARY,
                'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase'
              )}
            >
              <Plus className="h-4 w-4" />
              Add Booth
            </Link>
          </div>
        </div>

        {/* Search & Tabs */}
        <div className="mt-5 flex flex-col gap-3 border-t border-zinc-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <FilterTab
              isActive={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              label="All"
              icon={<Palette className="h-3.5 w-3.5" />}
            />
            <FilterTab
              isActive={activeTab === 'saved'}
              onClick={() => setActiveTab('saved')}
              label="Saved"
              icon={<Bookmark className="h-3.5 w-3.5" />}
            />
          </div>

          <div className="flex flex-1 items-center gap-2 sm:max-w-xs">
            <TextInput
              icon={Search}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder="Search artist, table, hall..."
              inputSize="sm"
              wrapperClassName="w-full"
            />
            {hasFilters && (
              <ClearFiltersButton
                size="sm"
                onClear={() => {
                  setSearchQuery('');
                  setSelectedTag('');
                }}
              />
            )}
          </div>
        </div>

        {/* Tag Filter Chips */}
        <div
          ref={tagsRef}
          style={tagsMaskStyle}
          className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedTag('')}
            className={cn(
              'border-ink shrink-0 cursor-pointer border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase transition-colors',
              selectedTag === ''
                ? 'bg-accent text-white'
                : 'bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
            )}
          >
            All Tags
          </button>
          {ARTIST_TAGS.map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(active ? '' : tag)}
                className={cn(
                  'border-ink shrink-0 cursor-pointer border px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase transition-colors',
                  active
                    ? 'bg-accent text-white'
                    : 'bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                )}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      {isArtistsLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ArtistCardSkeleton key={i} />
          ))}
        </div>
      ) : displayedArtists.length === 0 ? (
        <div className="border-ink border-2 bg-white p-8 shadow-[4px_4px_0_var(--ink)] dark:bg-zinc-900">
          <EmptyState
            title={
              activeTab === 'saved'
                ? 'No Saved Artists'
                : hasFilters
                  ? 'No Matching Artists'
                  : 'No Artists Listed Yet'
            }
            description={
              activeTab === 'saved'
                ? 'Bookmark your favorite Artist Alley booths to find them quickly here.'
                : hasFilters
                  ? 'Try adjusting your search query or selected tag.'
                  : 'Be the first artist to share your booth, table number, and merch previews!'
            }
            action={
              hasFilters ? (
                <ClearFiltersButton
                  onClear={() => {
                    setSearchQuery('');
                    setSelectedTag('');
                  }}
                />
              ) : activeTab === 'all' ? (
                <Link
                  href={createHref}
                  className={cn(
                    CONBLOCK_PRIMARY,
                    'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase'
                  )}
                >
                  <Plus className="h-4 w-4" />
                  Add Booth
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {displayedArtists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} conventionSlug={conventionSlug} />
          ))}
        </div>
      )}
    </div>
  );
}
