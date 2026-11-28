'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Palette, Plus } from 'lucide-react';
import { MikuLoader } from '@/shared/components/miku';
import {
  BackLink,
  ClearFiltersButton,
  CONBLOCK_PRIMARY,
  CopyLinkButton,
  EmptyState,
  FilterTab,
  RefreshButton,
  SearchInput,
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

  const { ref: controlsRef, maskStyle: controlsMaskStyle } = useHorizontalScrollAffordance();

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
      <BackLink href={conventionHref}>Back to {convention?.name || 'Convention'}</BackLink>

      {/* Header Card */}
      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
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

        {/* Filter Bar (Freebies layout) */}
        <div className="mt-5 flex flex-col gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          {/* Row 1: Filter Tabs */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <FilterTab
              isActive={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              label="All"
              icon={<Palette className="h-4 w-4 shrink-0" />}
            />
            <FilterTab
              isActive={activeTab === 'saved'}
              onClick={() => setActiveTab('saved')}
              label="Saved"
              icon={<Bookmark className="h-4 w-4 shrink-0" />}
            />
          </div>

          {/* Row 2: Search & Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative w-full max-w-full shrink-0 sm:w-80">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                onClear={() => setSearchQuery('')}
                placeholder="Search artist, booth, hall..."
              />
            </div>

            <div
              ref={controlsRef}
              style={controlsMaskStyle}
              className="flex w-full max-w-full min-w-0 scrollbar-none items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:gap-2"
            >
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                aria-label="Filter by tag"
                className="border-ink hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop h-10 max-w-[160px] shrink-0 cursor-pointer border-2 bg-white px-3 text-xs font-bold uppercase shadow-[2px_2px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none focus:outline-none sm:max-w-[190px] dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="">All Tags ({ARTIST_TAGS.length})</option>
                {ARTIST_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <ClearFiltersButton
                  size="sm"
                  onClear={() => {
                    setSearchQuery('');
                    setSelectedTag('');
                  }}
                />
              )}

              <RefreshButton
                onRefresh={handleRefresh}
                status={refreshStatus}
                entityName="artist alley"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Grid */}
      {isArtistsLoading ? (
        <div className="grid grid-cols-1 gap-4 min-[550px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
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
        <div className="grid grid-cols-1 gap-4 min-[550px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {displayedArtists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} conventionSlug={conventionSlug} />
          ))}
        </div>
      )}
    </div>
  );
}
