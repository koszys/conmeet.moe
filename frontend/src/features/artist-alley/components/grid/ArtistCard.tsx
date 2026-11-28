'use client';

import Link from 'next/link';
import { MapPin, Palette } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { Badge, BookmarkButton, PhotoCollagePreview, SocialBadges } from '@/shared/components/ui';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { useToggleFavoriteArtist } from '../../api';
import type { ArtistEntry } from '../../types';

export interface ArtistCardProps {
  artist: ArtistEntry;
  conventionSlug: string;
}

export function ArtistCard({ artist, conventionSlug }: ArtistCardProps) {
  const { user } = useAuth();
  const toggleFavorite = useToggleFavoriteArtist();
  const { isGuestSaved, toggleGuestSave } = useGuestSaves();

  const isFavorited = user ? artist.is_favorited : isGuestSaved('artists', artist.id);

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toggleGuestSave('artists', artist.id);
      return;
    }
    toggleFavorite.mutate(artist.id);
  };

  const artistHref = `/conventions/${conventionSlug}/artist-alley/${artist.slug || artist.id}`;
  const previewPhotos = artist.preview_photos || [];
  const visibleTags = artist.tags.slice(0, 3);
  const extraTagCount = Math.max(0, artist.tags.length - visibleTags.length);

  return (
    <article className="border-ink group relative flex flex-col border-2 bg-white shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-900">
      {/* Navigation Link */}
      <Link
        href={artistHref}
        aria-label={`View artist: ${artist.name}`}
        className="absolute inset-x-0 top-0 bottom-14 z-0 cursor-pointer"
      />

      {/* Preview */}
      <PhotoCollagePreview
        photos={previewPhotos}
        alt={artist.name}
        emptyIcon={Palette}
        emptyLabel="Artist Booth"
      >
        {/* Table Badge */}
        {artist.table_number && (
          <div className="absolute top-2.5 left-2.5">
            <Badge
              variant="accent"
              size="sm"
              className="border-ink border font-mono text-[11px] font-black shadow-[1px_1px_0_var(--ink)]"
            >
              {artist.table_number}
            </Badge>
          </div>
        )}

        {/* Item Count Badge */}
        <div className="absolute top-2.5 right-2.5">
          <Badge
            variant="default"
            size="sm"
            className="border-ink border bg-white/95 font-mono text-[11px] font-black text-zinc-950 shadow-[1px_1px_0_var(--ink)] backdrop-blur-xs dark:bg-zinc-900/95 dark:text-zinc-50"
          >
            {artist.photos_count} {artist.photos_count === 1 ? 'item' : 'items'}
          </Badge>
        </div>
      </PhotoCollagePreview>

      {/* Content */}
      <div className="pointer-events-none flex flex-1 flex-col p-3 sm:p-4">
        <h3 className="font-display group-hover:text-accent-pop line-clamp-1 text-sm leading-snug tracking-wide uppercase transition-colors sm:text-base">
          {artist.name}
        </h3>

        {artist.location && (
          <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-300">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{artist.location}</span>
          </div>
        )}

        {artist.description && (
          <p className="mt-1.5 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-300">
            {artist.description}
          </p>
        )}

        {visibleTags.length > 0 && (
          <div className="mt-2.5 mb-2.5 flex flex-wrap gap-1.5 sm:mb-3">
            {visibleTags.map((tag) => (
              <Badge key={tag} variant="outline" size="sm" className="text-[10px]">
                {tag}
              </Badge>
            ))}
            {extraTagCount > 0 && (
              <Badge variant="default" size="sm" className="text-[10px]">
                +{extraTagCount}
              </Badge>
            )}
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="pointer-events-auto relative z-10 mt-auto flex items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 sm:pt-3 dark:border-zinc-800">
          <div className="min-w-0 flex-1">
            <SocialBadges links={artist.social_links} size="xs" iconOnlyOnMobile />
          </div>

          <BookmarkButton
            variant="icon"
            isSaved={isFavorited}
            onClick={handleToggleFavorite}
            title={isFavorited ? 'Remove from saved' : 'Save artist'}
            ariaLabel={isFavorited ? 'Remove from saved' : 'Save artist'}
          />
        </div>
      </div>
    </article>
  );
}
