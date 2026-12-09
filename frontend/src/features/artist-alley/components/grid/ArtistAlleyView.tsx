'use client';

import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Bookmark, Palette, Plus } from 'lucide-react';
import { MikuLoader } from '@/shared/components/miku';
import {
  BackLink,
  Button,
  ClearFiltersButton,
  ConventionPageHeader,
  EmptyState,
  FilterTab,
  LinkButton,
  Pagination,
  RefreshButton,
  ScrollableCardGrid,
  SearchInput,
} from '@/shared/components/ui';
import { useHorizontalScrollAffordance, useRefreshAction } from '@/shared/hooks';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { useAuth } from '@/features/auth';
import { formatSlugToTitle } from '@/features/conventions';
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
  const [activeTab, setActiveTabState] = useState<ArtistTabOption>('all');
  const [searchQuery, setSearchQueryState] = useState('');
  const [selectedTag, setSelectedTagState] = useState<string>('');
  const [page, setPage] = useState(1);

  const setActiveTab = (tab: ArtistTabOption) => {
    setActiveTabState(tab);
    setPage(1);
  };
  const setSearchQuery = (q: string) => {
    setSearchQueryState(q);
    setPage(1);
  };
  const setSelectedTag = (tag: string) => {
    setSelectedTagState(tag);
    setPage(1);
  };

  const { data: convention, isLoading: isConLoading } = useConvention(conventionSlug);
  const { data: settings } = useArtistAlleySettings();
  const isUnmounted =
    Boolean(convention?.unmount_artist_alley) || Boolean(settings?.unmount_all_artist_alley);

  const {
    data: artistsData,
    isLoading: isArtistsLoading,
    refetch: refetchArtists,
  } = useConventionArtists(conventionSlug, {
    q: searchQuery.trim() || undefined,
    tag: selectedTag || undefined,
    tab: !user && activeTab === 'saved' ? 'all' : activeTab,
    page,
  });
  const artists = artistsData?.results;
  const totalPages = Math.max(1, Math.ceil((artistsData?.count ?? 0) / 24));

  const { isGuestSaved } = useGuestSaves();

  const displayedArtists = useMemo(() => {
    if (!artists) return [];
    if (!user && activeTab === 'saved') {
      return artists.filter((a) => isGuestSaved('artists', a.id));
    }
    return artists;
  }, [artists, user, activeTab, isGuestSaved]);

  const { refreshStatus, triggerRefresh: handleRefresh } = useRefreshAction(() =>
    Promise.all([queryClient.invalidateQueries({ queryKey: artistKeys.all }), refetchArtists()])
  );

  const { ref: controlsRef, maskStyle: controlsMaskStyle } = useHorizontalScrollAffordance();

  const conventionHref = `/conventions/${conventionSlug}`;
  const createHref = `/conventions/${conventionSlug}/artist-alley/new`;
  const displayName = convention?.name || formatSlugToTitle(conventionSlug);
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
      <BackLink href={conventionHref}>Back to {displayName} Overview</BackLink>

      {/* Header Card */}
      <ConventionPageHeader
        icon={<Palette className="text-accent dark:text-accent-soft h-6 w-6 shrink-0" />}
        title="Artist Alley"
        description={
          <>
            Browse artist booths, merch previews, and table numbers at{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
              {convention?.name || conventionSlug}
            </span>
            .
          </>
        }
        createHref={createHref}
        createLabel="Add Booth"
        createMobileLabel="Add"
      />

      {/* Filter Bar */}
      <div className="border-ink flex flex-col gap-3 border-b-2 pb-5">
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
            className="flex w-full max-w-full min-w-0 scrollbar-none items-center gap-1.5 overflow-x-auto pr-3 pb-1 sm:w-auto sm:gap-2"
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

            <RefreshButton
              onRefresh={handleRefresh}
              status={refreshStatus}
              entityName="artist alley"
            />
          </div>
        </div>
      </div>

      {/* Grid */}
      {isArtistsLoading ? (
        <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ArtistCardSkeleton key={i} />
          ))}
        </div>
      ) : displayedArtists.length === 0 ? (
        <EmptyState
          mascot
          mascotSpeech={
            hasFilters
              ? searchQuery.trim()
                ? 'Try another search!'
                : 'Try another tag!'
              : activeTab === 'saved'
                ? 'Bookmark your favorites!'
                : 'Share your booth!'
          }
          title={
            hasFilters
              ? activeTab === 'saved'
                ? 'No Matching Saved Artists'
                : 'No Matching Artists Found'
              : activeTab === 'saved'
                ? 'No Saved Artists Yet'
                : 'No Artists Listed Yet'
          }
          shadow
          action={
            hasFilters ? (
              <>
                <ClearFiltersButton
                  onClear={() => {
                    setSearchQuery('');
                    setSelectedTag('');
                  }}
                />
                {activeTab === 'saved' ? (
                  <Button variant="secondary" onClick={() => setActiveTab('all')}>
                    Browse All Artists
                  </Button>
                ) : (
                  <LinkButton variant="secondary" href={createHref}>
                    <Plus className="h-4 w-4" />
                    <span>Add Booth</span>
                  </LinkButton>
                )}
              </>
            ) : activeTab === 'saved' ? (
              <Button variant="secondary" onClick={() => setActiveTab('all')}>
                Browse All Artists
              </Button>
            ) : (
              <LinkButton variant="primary" href={createHref}>
                <Plus className="h-4 w-4" />
                <span>Add Booth</span>
              </LinkButton>
            )
          }
        />
      ) : (
        <ScrollableCardGrid
          count={displayedArtists.length}
          alwaysSlider
          desktopSliderColsClass="lg:auto-cols-[minmax(320px,calc(50%-0.625rem))]"
          fallbackGridClasses="gap-4 min-[550px]:grid-cols-2 sm:gap-5"
        >
          {displayedArtists.map((artist) => (
            <ArtistCard key={artist.id} artist={artist} conventionSlug={conventionSlug} />
          ))}
        </ScrollableCardGrid>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex justify-center">
          <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
}
