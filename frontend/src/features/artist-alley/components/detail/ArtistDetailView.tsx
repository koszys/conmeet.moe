'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { BookmarkPlus, Clock, MapPin } from 'lucide-react';
import { MikuLoader } from '@/shared/components/miku';
import {
  BackLink,
  Badge,
  BookmarkButton,
  Button,
  CopyLinkButton,
  CreatorCredit,
  DeleteButton,
  DetailNotFound,
  EditButton,
  EmptyState,
  ExpandableImage,
  GalleryLightbox,
  ScrollableCardGrid,
  SocialBadges,
} from '@/shared/components/ui';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { useAuth } from '@/features/auth';
import { findMapPinForTarget, useConvention, ViewOnVenueMapButton } from '@/features/conventions';
import { CommentSection } from '@/features/comments';
import { formatSlugToTitle } from '@/features/conventions';
import { useArtistAlleySettings, useArtistDetail, useToggleFavoriteArtist } from '../../api';
import type { ArtistEntryDetail } from '../../types';
import { ArtistUploadForm } from '../form/ArtistUploadForm';
import { DeleteArtistModal } from './DeleteArtistModal';
import { SaveTemplateModal } from './SaveTemplateModal';

function ArtistHeaderDetails({
  artist,
  conventionSlug,
  isFavorited,
  onToggleFavorite,
}: {
  artist: ArtistEntryDetail;
  conventionSlug: string;
  isFavorited: boolean;
  onToggleFavorite: () => void;
}) {
  const { data: convention } = useConvention(conventionSlug);
  const mapPinMatch = findMapPinForTarget(convention, 'artist', artist.id);

  return (
    <div className="min-w-0 flex-1 space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          {artist.table_number && (
            <Badge variant="accent" size="md" className="font-mono font-black">
              {artist.table_number}
            </Badge>
          )}
          {artist.location && (
            <Badge variant="outline" size="md" icon={MapPin}>
              {artist.location}
            </Badge>
          )}
        </div>

        <h1 className="font-display mt-3 text-2xl font-bold tracking-wide break-words uppercase sm:text-3xl @min-[720px]:text-4xl">
          {artist.name}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-zinc-600 dark:text-zinc-200">
          <CreatorCredit
            show={false}
            name={artist.created_by_name}
            fallback="Artist"
            prefix=""
            size="sm"
          />
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-300" />
            <span>
              {new Date(artist.created_at).toLocaleDateString(undefined, {
                dateStyle: 'medium',
              })}
            </span>
          </span>
        </div>

        {artist.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {artist.tags.map((tag) => (
              <Badge key={tag} variant="outline" size="sm">
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {artist.social_links && Object.keys(artist.social_links).length > 0 && (
        <div className="border-t border-zinc-200 pt-2 dark:border-zinc-800">
          <span className="font-display mb-2 block text-[11px] tracking-wider text-zinc-500 uppercase dark:text-zinc-300">
            Socials
          </span>
          <SocialBadges links={artist.social_links} />
        </div>
      )}

      {artist.description && (
        <div className="border-t border-zinc-200 pt-2 text-sm leading-relaxed text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
          <p className="whitespace-pre-line">{artist.description}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <BookmarkButton
          variant="responsive"
          isSaved={isFavorited}
          onClick={onToggleFavorite}
          savedLabel="Saved"
          unsavedLabel="Save"
          className="h-9 sm:h-10"
        />

        <CopyLinkButton variant="responsive" className="h-9 sm:h-10" />

        {mapPinMatch && (
          <ViewOnVenueMapButton
            slug={conventionSlug}
            mapId={mapPinMatch.mapId}
            pinId={mapPinMatch.pin.id}
            variant="responsive"
            className="h-9 w-9 sm:h-10 sm:w-auto"
          />
        )}
      </div>
    </div>
  );
}

export interface ArtistDetailViewProps {
  conventionSlug: string;
  artistId: number | string;
}

export function ArtistDetailView({ conventionSlug, artistId }: ArtistDetailViewProps) {
  const router = useRouter();
  const { user } = useAuth();

  const { data: settings } = useArtistAlleySettings();
  const { data: artist, isLoading, isError } = useArtistDetail(artistId, conventionSlug);
  const toggleFavorite = useToggleFavoriteArtist();
  const { isGuestSaved, toggleGuestSave } = useGuestSaves();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isSaveTemplateOpen, setIsSaveTemplateOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [infographicLightboxIndex, setInfographicLightboxIndex] = useState<number | null>(null);

  const [prevUser, setPrevUser] = useState(user);
  if (prevUser !== user) {
    setPrevUser(user);
    if (!user) {
      setIsEditing(false);
      setIsDeleteOpen(false);
    }
  }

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
      <DetailNotFound
        title="Artist Booth Not Found"
        description="This artist booth does not exist."
        backHref={alleyHref}
        backLabel="Back to Artist Alley"
      />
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
        <BackLink href={alleyHref}>
          Back to {artist.convention_name || formatSlugToTitle(conventionSlug)} Artist Alley
        </BackLink>

        {(user || artist.is_owner) && (
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setIsSaveTemplateOpen(true)}
                title="Save this booth as a reusable template"
              >
                <BookmarkPlus className="h-4 w-4" />
                <span className="hidden sm:inline">Save as Template</span>
                <span className="sm:hidden">Template</span>
              </Button>
            )}
            {artist.is_owner && (
              <>
                <EditButton
                  variant="button"
                  onClick={() => setIsEditing(true)}
                  title="Edit Artist Booth"
                  ariaLabel="Edit Artist Booth"
                />
                <DeleteButton
                  variant="button"
                  colorStyle="danger-solid"
                  onClick={() => setIsDeleteOpen(true)}
                  title="Delete Artist Booth"
                  ariaLabel="Delete Artist Booth"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Header Card */}
      <section className="border-ink @container border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
        {artist.cover_image && artist.cover_layout === 'poster' ? (
          <div className="flex flex-col gap-6 @min-[720px]:flex-row @min-[720px]:items-start @min-[720px]:gap-8">
            {/* Poster Column */}
            <div className="mx-auto w-full max-w-[280px] shrink-0 sm:max-w-[300px] @min-[720px]:mx-0">
              <ExpandableImage
                src={artist.cover_image}
                alt={`${artist.name} cover`}
                title="Click to expand full cover"
                className="border-ink group/poster relative aspect-[3/4] w-full overflow-hidden border-2 bg-zinc-950 shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--ink)]"
                lightboxTitle={artist.name}
                lightboxSubtitle="Click anywhere outside or press Esc to close"
              >
                <Image
                  src={artist.cover_image}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="(max-width: 768px) 320px, 400px"
                  className="scale-125 object-cover opacity-35 blur-lg"
                />
                <Image
                  src={artist.cover_image}
                  alt={`${artist.name} cover`}
                  fill
                  priority
                  sizes="(max-width: 768px) 320px, 400px"
                  className="object-contain transition-transform duration-300 group-hover/poster:scale-102"
                />
              </ExpandableImage>
            </div>

            {/* Details Column */}
            <ArtistHeaderDetails
              artist={artist}
              conventionSlug={conventionSlug}
              isFavorited={isFavorited}
              onToggleFavorite={handleToggleFavorite}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {artist.cover_image && (
              <div className="border-ink relative aspect-[16/9] max-h-80 w-full overflow-hidden border-2 bg-zinc-100 dark:bg-zinc-800">
                <ExpandableImage
                  src={artist.cover_image}
                  thumbnailSrc={artist.cover_image_thumb || artist.cover_image}
                  alt={`${artist.name} cover`}
                  lightboxTitle={artist.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 896px"
                  className="h-full w-full"
                  imageClassName="object-cover"
                />
              </div>
            )}
            <ArtistHeaderDetails
              artist={artist}
              conventionSlug={conventionSlug}
              isFavorited={isFavorited}
              onToggleFavorite={handleToggleFavorite}
            />
          </div>
        )}
      </section>

      {/* Merch Infographics / Menus */}
      {((artist.infographics && artist.infographics.length > 0) || artist.infographic_image) && (
        <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
          <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="font-display text-base tracking-wider uppercase sm:text-lg">
              Merch Menus / Infographics
            </h2>
          </div>

          {artist.infographics && artist.infographics.length > 0 ? (
            <ScrollableCardGrid
              count={artist.infographics.length}
              rows={1}
              alwaysSlider
              mobileSliderColsClass="auto-cols-[minmax(130px,calc(50%-0.375rem))] sm:auto-cols-[minmax(160px,calc(33.333%-0.67rem))]"
              fallbackGridClasses="grid-cols-2 gap-3 min-[600px]:grid-cols-3 sm:gap-4"
            >
              {artist.infographics.map((info, index) => (
                <button
                  key={info.id}
                  type="button"
                  onClick={() => setInfographicLightboxIndex(index)}
                  className="border-ink group relative aspect-[3/4] w-full cursor-zoom-in overflow-hidden border-2 bg-zinc-100 shadow-[3px_3px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_var(--ink)] dark:bg-zinc-800"
                >
                  <Image
                    src={info.image_thumb || info.image}
                    alt={`${artist.name} merch menu ${index + 1}`}
                    fill
                    sizes="(max-width: 600px) 50vw, 33vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ))}
            </ScrollableCardGrid>
          ) : artist.infographic_image ? (
            <div className="flex justify-center">
              <ExpandableImage
                src={artist.infographic_image}
                thumbnailSrc={artist.infographic_image_thumb || artist.infographic_image}
                alt={`${artist.name} merch menu`}
                title="Click to expand merch menu"
                lightboxTitle={`${artist.name} — Merch Menu`}
                lightboxSubtitle="Click anywhere outside or press Esc to close"
                fill={false}
                width={1200}
                height={1600}
                className="border-ink inline-block max-w-full overflow-hidden border-2 bg-zinc-100 shadow-[4px_4px_0_var(--ink)] dark:bg-zinc-800"
                imageClassName="block max-h-[560px] w-auto max-w-full object-contain"
              />
            </div>
          ) : null}
        </div>
      )}

      {/* Catalogue / Merch Grid */}
      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-6 dark:bg-zinc-900">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="font-display text-base tracking-wider uppercase sm:text-lg">
            Merch & Portfolio
          </h2>
        </div>

        {artist.photos.length === 0 ? (
          <EmptyState
            title="No Preview Images"
            description="This artist hasn't uploaded merch or portfolio images yet."
          />
        ) : (
          <ScrollableCardGrid
            count={artist.photos.length}
            minCountForSlider={5}
            alwaysSlider
            mobileSliderColsClass="auto-cols-[minmax(130px,calc(50%-0.375rem))] sm:auto-cols-[minmax(145px,calc(33.333%-0.5rem))]"
            desktopSliderColsClass="md:auto-cols-[minmax(160px,calc(25%-0.95rem))]"
            fallbackGridClasses="grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
          >
            {artist.photos.map((photo, index) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setLightboxIndex(index)}
                className="border-ink group relative aspect-square w-full cursor-zoom-in overflow-hidden border-2 bg-zinc-100 text-left shadow-[3px_3px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[1px_1px_0_var(--ink)] dark:bg-zinc-800"
              >
                <Image
                  src={photo.image_thumb || photo.image}
                  alt={photo.caption || `${artist.name} item ${index + 1}`}
                  fill
                  sizes="(max-width: 640px) 50vw, 25vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {photo.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-2 pt-6">
                    <p className="line-clamp-2 text-xs leading-snug font-semibold break-words text-white">
                      {photo.caption}
                    </p>
                  </div>
                )}
              </button>
            ))}
          </ScrollableCardGrid>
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

      {/* Infographic Lightbox */}
      <GalleryLightbox
        photos={artist.infographics || []}
        initialIndex={infographicLightboxIndex ?? 0}
        isOpen={infographicLightboxIndex !== null}
        onClose={() => setInfographicLightboxIndex(null)}
        title={`${artist.name} — Merch Menu`}
        showDownload
      />

      {/* Delete Modal */}
      <DeleteArtistModal
        artist={{ id: artist.id, name: artist.name }}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onSuccess={() => router.push(alleyHref)}
      />

      {/* Save as Template Modal */}
      <SaveTemplateModal
        artist={{ id: artist.id, name: artist.name }}
        isOpen={isSaveTemplateOpen}
        onClose={() => setIsSaveTemplateOpen(false)}
      />
    </div>
  );
}
