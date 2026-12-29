'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import DOMPurify from 'isomorphic-dompurify';
import { ArrowRight, Camera, Clock, MapPin, Trash2, Users } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { CommentSection } from '@/features/comments';
import { findMapPinForTarget, useConvention, ViewOnVenueMapButton } from '@/features/conventions';
import { isMeetupMutationLocked } from '@/features/conventions/utils/dates';
import {
  Alert,
  BackLink,
  Badge,
  BookmarkButton,
  Button,
  CONBLOCK_PRIMARY,
  CopyLinkButton,
  CreatorCredit,
  DeleteButton,
  DetailNotFound,
  EditButton,
  EmptyState,
  ExpandableImage,
  RefreshButton,
  ScrollableCardGrid,
} from '@/shared/components/ui';
import { useRefreshAction } from '@/shared/hooks';
import { formatMeetupTimeRange } from '@/shared/lib/dates';
import { useGuestSaves } from '@/shared/lib/guestSaves';
import { cn } from '@/shared/lib/utils';
import {
  albumKeys,
  useMeetup,
  useMeetupAlbums,
  useMeetupSettings,
  useToggleSaveMeetup,
} from '../../api';
import { AlbumCard, AlbumCardSkeleton } from '../gallery';
import { GoingButton } from '../GoingButton';
import { MeetupForm } from '../form';
import { MeetupDetailSkeleton } from './MeetupDetailSkeleton';
import { DeleteMeetupModal } from './DeleteMeetupModal';
import { RequestDeleteMeetupModal } from './RequestDeleteMeetupModal';

interface MeetupDetailViewProps {
  conventionSlug: string;
  meetupId: number | string;
}

export function MeetupDetailView({ conventionSlug, meetupId }: MeetupDetailViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: convention } = useConvention(conventionSlug);
  const { data: meetup, isLoading, isError } = useMeetup(meetupId);
  const mapPinMatch = findMapPinForTarget(convention, 'meetup', meetup?.id);
  const { data: meetupSettings } = useMeetupSettings();
  const isGalleryUnmounted =
    Boolean(meetup?.unmount_albums) || Boolean(meetupSettings?.unmount_all_albums);
  const {
    data: albumsData,
    isLoading: isAlbumsLoading,
    refetch: refetchAlbums,
  } = useMeetupAlbums(meetupId, 'popular', { page_size: 6 });
  const albums = albumsData?.results;
  const { refreshStatus, triggerRefresh: handleRefreshAlbums } = useRefreshAction(() =>
    Promise.all([queryClient.invalidateQueries({ queryKey: albumKeys.all }), refetchAlbums()])
  );
  const toggleSave = useToggleSaveMeetup();
  const { isGuestSaved, toggleGuestSave } = useGuestSaves();

  const [isEditing, setIsEditing] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isRequestDeleteOpen, setIsRequestDeleteOpen] = useState(false);

  const [prevUser, setPrevUser] = useState(user);
  if (prevUser !== user) {
    setPrevUser(user);
    if (!user) {
      setIsEditing(false);
      setIsDeleteOpen(false);
      setIsRequestDeleteOpen(false);
    }
  }

  const meetupSlugOrId = meetup?.slug || meetupId;
  const galleryHref = `/conventions/${conventionSlug}/meetups/${meetupSlugOrId}/gallery`;

  const handleOpenEdit = () => {
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleCloseEdit = () => {
    setIsEditing(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (isLoading) {
    return <MeetupDetailSkeleton />;
  }

  if (isError || !meetup) {
    return (
      <DetailNotFound
        title="Meetup Not Found"
        description="This meetup does not exist."
        backHref={`/conventions/${conventionSlug}/meetups`}
        backLabel="Back to All Meetups"
      />
    );
  }

  if (isEditing) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <MeetupForm
          conventionSlug={conventionSlug}
          initialData={meetup}
          onSuccess={handleCloseEdit}
          onCancel={handleCloseEdit}
        />
      </div>
    );
  }

  const isAdmin = Boolean(user && user.role === 'admin');
  const isOwner = Boolean(user && meetup.is_owner);
  const isOwnerOrAdmin = isOwner || isAdmin;
  const isSaved = user ? meetup.is_saved : isGuestSaved('meetups', meetup.id);
  const isLocked = isMeetupMutationLocked({ ends_at: meetup.convention_ends_at });

  const handleToggleSave = () => {
    if (!user) {
      toggleGuestSave('meetups', meetup.id);
      return;
    }
    toggleSave.mutate(meetup.id);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      {/* Top Navigation Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BackLink href={`/conventions/${conventionSlug}/meetups`}>Back to Meetups</BackLink>

        {isOwnerOrAdmin && (
          <div className="flex items-center gap-2">
            <EditButton
              variant="button"
              disabled={isLocked}
              title={
                isLocked
                  ? 'Meetups cannot be edited more than one week after the convention has ended'
                  : 'Edit'
              }
              onClick={handleOpenEdit}
            />
            {isAdmin ? (
              <DeleteButton
                variant="button"
                colorStyle="danger-solid"
                disabled={isLocked}
                title={
                  isLocked
                    ? 'Meetups cannot be deleted more than one week after the convention has ended'
                    : 'Delete'
                }
                onClick={() => setIsDeleteOpen(true)}
              />
            ) : isOwner ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isLocked || Boolean(meetup.has_pending_deletion_request)}
                title={
                  isLocked
                    ? 'Meetup deletion requests cannot be submitted more than one week after the convention has ended'
                    : meetup.has_pending_deletion_request
                      ? 'A deletion request is already pending admin review'
                      : 'Request Deletion'
                }
                onClick={() => setIsRequestDeleteOpen(true)}
                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>
                  {meetup.has_pending_deletion_request ? 'Deletion Requested' : 'Request Deletion'}
                </span>
              </Button>
            ) : null}
          </div>
        )}
      </div>

      {isOwnerOrAdmin && meetup.has_pending_deletion_request && (
        <Alert variant="info" title="Deletion Request Pending">
          A deletion request for this meetup is currently awaiting admin review.
        </Alert>
      )}

      {/* Main Hero Card */}
      <article className="border-ink border-2 bg-white shadow-[4px_4px_0_var(--ink)] sm:shadow-[6px_6px_0_var(--ink)] dark:bg-zinc-900">
        {meetup.image_layout === 'poster' && meetup.image ? (
          // Split Poster Layout
          <div className="p-4 sm:p-6 md:p-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
              {/* Poster Column */}
              <div className="mx-auto w-full max-w-[280px] sm:max-w-[320px] md:mx-0">
                <ExpandableImage
                  src={meetup.image}
                  alt={meetup.name}
                  title="Click to expand full flyer"
                  className="border-ink group/poster relative aspect-[3/4] w-full overflow-hidden border-2 bg-zinc-950 shadow-[4px_4px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0_var(--ink)]"
                  lightboxTitle={meetup.name}
                  lightboxSubtitle="Click anywhere outside or press Esc to close"
                >
                  {/* Ambient backdrop */}
                  <Image
                    src={meetup.image}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="(max-width: 768px) 320px, 400px"
                    className="scale-125 object-cover opacity-35 blur-lg"
                  />
                  {/* Crisp uncropped foreground poster */}
                  <Image
                    src={meetup.image}
                    alt={meetup.name}
                    fill
                    priority
                    sizes="(max-width: 768px) 320px, 400px"
                    className="object-contain transition-transform duration-300 group-hover/poster:scale-102"
                  />
                </ExpandableImage>
              </div>

              {/* Details Column */}
              <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch">
                <div>
                  {/* Status Badges */}
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    {meetup.is_official ? (
                      <Badge variant="pop" size="md">
                        Official Convention Meetup
                      </Badge>
                    ) : (
                      <Badge variant="default" size="md">
                        Community Meetup
                      </Badge>
                    )}
                  </div>

                  {/* Title */}
                  <h1 className="font-display text-2xl font-black tracking-wide uppercase sm:text-3xl lg:text-4xl">
                    {meetup.name}
                  </h1>

                  {/* Info Pills */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                    <div className="flex items-center gap-2 font-semibold text-teal-700 dark:text-teal-400">
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>{formatMeetupTimeRange(meetup.starts_at, meetup.ends_at)}</span>
                    </div>

                    {meetup.location && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                        <span>{meetup.location}</span>
                      </div>
                    )}

                    <CreatorCredit
                      show={false}
                      name={meetup.created_by_name}
                      fallback="Attendee"
                      showAtPrefix={false}
                      size="sm"
                    />
                  </div>
                </div>

                {/* Action Row */}
                <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-zinc-200 pt-6 sm:gap-3 dark:border-zinc-800">
                  <GoingButton meetup={meetup} conventionSlug={conventionSlug} size="responsive" />

                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <BookmarkButton
                      variant="responsive"
                      isSaved={isSaved}
                      onClick={handleToggleSave}
                      savedLabel="Saved"
                      unsavedLabel="Save Meetup"
                    />
                    <CopyLinkButton variant="responsive" size="md" />
                    {mapPinMatch && (
                      <ViewOnVenueMapButton
                        slug={conventionSlug}
                        mapId={mapPinMatch.mapId}
                        pinId={mapPinMatch.pin.id}
                        variant="responsive"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Classic Banner Layout
          <>
            {meetup.image ? (
              <ExpandableImage
                src={meetup.image}
                alt={meetup.name}
                title="Click to view full image"
                className="border-ink group/banner relative aspect-[21/9] w-full overflow-hidden border-b-2 bg-zinc-100 sm:aspect-[24/9] dark:bg-zinc-800"
                imageClassName="object-cover object-top transition-transform duration-300 group-hover/banner:scale-102"
                priority
                sizes="(max-width: 1024px) 100vw, 896px"
                lightboxTitle={meetup.name}
                lightboxSubtitle="Click anywhere outside or press Esc to close"
              />
            ) : (
              <div className="border-ink border-b-2 bg-zinc-50 py-10 text-center dark:bg-zinc-950">
                <Users className="mx-auto h-12 w-12 text-zinc-300 dark:text-zinc-700" />
                <span className="font-display mt-2 block text-xs tracking-wider text-zinc-400 uppercase">
                  Community Cosplay Meetup
                </span>
              </div>
            )}

            <div className="p-4 sm:p-8">
              {/* Status Badges */}
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {meetup.is_official ? (
                  <Badge variant="pop" size="md">
                    Official Convention Meetup
                  </Badge>
                ) : (
                  <Badge variant="default" size="md">
                    Community Meetup
                  </Badge>
                )}
              </div>

              {/* Title */}
              <h1 className="font-display text-2xl font-black tracking-wide uppercase sm:text-3xl lg:text-4xl">
                {meetup.name}
              </h1>

              {/* Info Pills */}
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-600 dark:text-zinc-300">
                <div className="flex items-center gap-2 font-semibold text-teal-700 dark:text-teal-400">
                  <Clock className="h-4 w-4 shrink-0" />
                  <span>{formatMeetupTimeRange(meetup.starts_at, meetup.ends_at)}</span>
                </div>

                {meetup.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                    <span>{meetup.location}</span>
                  </div>
                )}

                <CreatorCredit
                  show={false}
                  name={meetup.created_by_name}
                  fallback="Attendee"
                  showAtPrefix={false}
                  size="sm"
                />
              </div>

              {/* Action Row */}
              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-zinc-200 pt-6 sm:gap-3 dark:border-zinc-800">
                <GoingButton meetup={meetup} conventionSlug={conventionSlug} size="responsive" />

                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  <BookmarkButton
                    variant="responsive"
                    isSaved={isSaved}
                    onClick={handleToggleSave}
                    savedLabel="Saved"
                    unsavedLabel="Save Meetup"
                  />
                  <CopyLinkButton variant="responsive" size="md" />
                  {mapPinMatch && (
                    <ViewOnVenueMapButton
                      slug={conventionSlug}
                      mapId={mapPinMatch.mapId}
                      pinId={mapPinMatch.pin.id}
                      variant="responsive"
                    />
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </article>

      {/* Meetup Details & Description */}
      {meetup.description && (
        <section className="border-ink border-2 bg-white p-6 shadow-[4px_4px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
          <h2 className="font-display border-ink inline-block border-b-2 pb-1 text-sm font-bold tracking-wider uppercase">
            About This Meetup
          </h2>
          <div
            className="[&_a]:text-accent mt-4 space-y-4 text-sm leading-relaxed text-zinc-700 sm:text-base dark:text-zinc-200 [&_a]:underline [&_a]:decoration-dotted [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(meetup.description) }}
          />
        </section>
      )}

      {/* Photo Gallery & Albums Section */}
      {!isGalleryUnmounted && (
        <section className="border-ink border-2 bg-white p-6 shadow-[4px_4px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <Link href={galleryHref} className="group inline-flex items-center gap-2">
                <Camera className="text-accent-pop h-5 w-5 transition-transform group-hover:scale-105" />
                <h2 className="font-display group-hover:text-accent-pop text-base font-bold tracking-wider uppercase transition-colors sm:text-lg">
                  Photo Gallery{albumsData && albumsData.count > 0 ? ` (${albumsData.count})` : ''}
                </h2>
              </Link>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                Attendee photo albums and memories from this meetup.
              </p>
            </div>

            <div className="flex items-center gap-2 sm:shrink-0">
              <Link
                href={galleryHref}
                className={cn(
                  CONBLOCK_PRIMARY,
                  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider whitespace-nowrap uppercase sm:px-3.5'
                )}
              >
                <span className="hidden sm:inline">View Gallery</span>
                <span className="sm:hidden">View</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Photo Albums */}
          {isAlbumsLoading ? (
            <div className="mt-6 grid grid-cols-1 gap-3.5 min-[380px]:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              <AlbumCardSkeleton />
              <AlbumCardSkeleton />
              <AlbumCardSkeleton />
            </div>
          ) : albums && albums.length > 0 ? (
            <div className="mt-6 space-y-4">
              <ScrollableCardGrid count={Math.min(albums.length, 6)}>
                {albums.slice(0, 6).map((album) => (
                  <AlbumCard
                    key={album.id}
                    album={album}
                    conventionSlug={conventionSlug}
                    meetupId={meetupSlugOrId}
                  />
                ))}
              </ScrollableCardGrid>
            </div>
          ) : (
            <EmptyState
              mascot
              mascotSpeech="Be the first to share photos!"
              title="No Photos in Gallery Yet"
              className="mt-6 border-zinc-300 dark:border-zinc-700"
              action={
                <Link
                  href={galleryHref}
                  className={cn(
                    CONBLOCK_PRIMARY,
                    'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold tracking-wider whitespace-nowrap uppercase'
                  )}
                >
                  <span className="hidden sm:inline">View Gallery</span>
                  <span className="sm:hidden">View</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </Link>
              }
            />
          )}
        </section>
      )}

      {/* Comments Section */}
      <CommentSection
        targetType="meetup"
        targetId={meetup.id}
        isUnmounted={meetup.unmount_comments}
        className="mt-8 border-t-2 border-zinc-200 pt-8 dark:border-zinc-800"
      />

      {/* Delete Confirmation Modal Popup (Admin) */}
      <DeleteMeetupModal
        meetup={meetup}
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onSuccess={() => router.push(`/conventions/${conventionSlug}/meetups`)}
      />

      {/* Deletion Request Modal Popup (Owner) */}
      <RequestDeleteMeetupModal
        meetup={meetup}
        isOpen={isRequestDeleteOpen}
        onClose={() => setIsRequestDeleteOpen(false)}
        onSuccess={() => setIsRequestDeleteOpen(false)}
      />
    </div>
  );
}
