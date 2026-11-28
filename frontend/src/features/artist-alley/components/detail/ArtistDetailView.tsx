'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Palette, User as UserIcon } from 'lucide-react';
import { MikuLoader } from '@/shared/components/miku';
import {
  BackLink,
  Badge,
  BookmarkButton,
  CONBLOCK_PRIMARY,
  CopyLinkButton,
  DeleteButton,
  EditButton,
  EmptyState,
  GalleryLightbox,
  SocialBadges,
} from '@/shared/components/ui';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { cn } from '@/shared/lib/utils';
import { useAuth } from '@/features/auth';
import { CommentSection } from '@/features/comments';
import { useArtistAlleySettings, useArtistDetail, useToggleFavoriteArtist } from '../../api';
import { ArtistUploadForm } from '../form/ArtistUploadForm';
import { DeleteArtistModal } from './DeleteArtistModal';

export interface ArtistDetailViewProps {
  conventionSlug: string;
  artistId: number | string;
}

export function ArtistDetailView({ conventionSlug, artistId }: ArtistDetailViewProps) {
  const router = useRouter();
  const { user } = useAuth();

  const { data: settings } = useArtistAlleySettings();
  const { data: artist, isLoading, isError } = useArtistDetail(artistId);
  const toggleFavorite = useToggleFavoriteArtist();
  const { isGuestSaved, toggleGuestSave } = useGuestSaves();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!user) {
      setIsEditing(false);
      setIsDeleteOpen(false);
    }
  }, [user]);

  const alleyHref = `/conventions/${conventionSlug}/artist-alley`;
  const isUnmounted = Boolean(artist?.unmount_entry) || Boolean(settings?.unmount_all_artist_alley);

  const isFavorited = Boolean(
    user ? artist?.is_favorited : artist ? isGuestSaved('artists', artist.id) : false
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] w-full flex-col items-center justify-center py-16">
        <MikuLoader message="Loading artist booth..." size="lg" />
      </div>
    );
  }

  if (isError || !artist || isUnmounted) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <EmptyState
          title="Artist Booth Not Found"
          action={
            <Link
              href={alleyHref}
              className={cn(
                CONBLOCK_PRIMARY,
                'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold uppercase'
              )}
            >
              Back to Artist Alley
            </Link>
          }
        />
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <ArtistUploadForm
          conventionSlug={conventionSlug}
          initialData={artist}
          onSuccess={() => setIsEditing(false)}
          onCancel={() => setIsEditing(false)}
        />
      </div>
    );
  }

  const handleToggleFavorite = () => {
    if (!user) {
      toggleGuestSave('artists', artist.id);
      return;
    }
    toggleFavorite.mutate(artist.id);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={alleyHref}>Back to Artist Alley</BackLink>

        {artist.is_owner && (
          <div className="flex items-center gap-2">
            <EditButton onClick={() => setIsEditing(true)} />
            <DeleteButton onClick={() => setIsDeleteOpen(true)} />
          </div>
        )}
      </div>

      {/* Header Card */}
      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {artist.table_number && (
                <Badge variant="accent" size="md" className="font-mono font-black">
                  Table {artist.table_number}
                </Badge>
              )}
              {artist.location && (
                <Badge variant="outline" size="md" className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {artist.location}
                </Badge>
              )}
            </div>

            <h1 className="font-display text-2xl tracking-wider uppercase sm:text-3xl">
              {artist.name}
            </h1>

            <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-300">
              <UserIcon className="h-3.5 w-3.5" />
              <span>
                Posted by{' '}
                <strong className="font-semibold text-zinc-800 dark:text-zinc-100">
                  @{artist.created_by_name || 'Artist'}
                </strong>
              </span>
            </div>

            {artist.description && (
              <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                {artist.description}
              </p>
            )}

            {artist.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {artist.tags.map((tag) => (
                  <Badge key={tag} variant="outline" size="sm">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            <div className="pt-2">
              <SocialBadges links={artist.social_links} />
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <BookmarkButton
              variant="button"
              isSaved={isFavorited}
              onClick={handleToggleFavorite}
              title={isFavorited ? 'Remove from saved' : 'Save artist'}
              ariaLabel={isFavorited ? 'Remove from saved' : 'Save artist'}
            />
            <CopyLinkButton label="Share" />
          </div>
        </div>
      </div>

      {/* Catalogue / Merch Grid */}
      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Palette className="text-accent dark:text-accent-soft h-5 w-5" />
            <h2 className="font-display text-base tracking-wider uppercase sm:text-lg">
              Merch & Portfolio ({artist.photos.length})
            </h2>
          </div>
        </div>

        {artist.photos.length === 0 ? (
          <EmptyState
            title="No Preview Images"
            description="This artist hasn't uploaded merch or portfolio images yet."
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {artist.photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="border-ink group relative aspect-square cursor-pointer overflow-hidden border-2 bg-zinc-100 text-left shadow-[3px_3px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_var(--ink)] dark:bg-zinc-800"
              >
                <Image
                  src={photo.image_thumb || photo.image}
                  alt={photo.caption || `${artist.name} item ${index + 1}`}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {photo.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2 pt-6">
                    <p className="line-clamp-1 text-xs font-semibold text-white">{photo.caption}</p>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Comments */}
      <CommentSection
        targetType="artist"
        targetId={artist.id}
        isUnmounted={artist.unmount_comments}
      />

      {/* Lightbox */}
      <GalleryLightbox
        photos={artist.photos}
        initialIndex={lightboxIndex ?? 0}
        isOpen={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        title={artist.name}
        showDownload={false}
      />

      {/* Delete Modal */}
      <DeleteArtistModal
        artist={{ id: artist.id, name: artist.name }}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onSuccess={() => router.push(alleyHref)}
      />
    </div>
  );
}
