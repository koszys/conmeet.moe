'use client';

import { GalleryLightbox, LikeButton } from '@/shared/components/ui';
import { useAuth } from '@/features/auth';
import { useToggleLikePhoto } from '../../../api';
import type { MeetupPhoto } from '../../../types';

export interface PhotoLightboxProps {
  photos: MeetupPhoto[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
  albumTitle?: string;
  conventionSlug: string;
  meetupSlugOrId: string | number;
}

export function PhotoLightbox({
  photos,
  initialIndex,
  isOpen,
  onClose,
  albumTitle = 'Photo',
  conventionSlug,
  meetupSlugOrId,
}: PhotoLightboxProps) {
  const { user } = useAuth();
  const toggleLikePhoto = useToggleLikePhoto();

  return (
    <GalleryLightbox
      photos={photos}
      initialIndex={initialIndex}
      isOpen={isOpen}
      onClose={onClose}
      title={albumTitle}
      showDownload
      renderActions={(activePhoto) => (
        <LikeButton
          variant="badge"
          isLiked={activePhoto.is_liked}
          count={activePhoto.likes_count}
          onClick={(e) => {
            e.stopPropagation();
            if (!user) {
              window.location.href = `/login?redirect=/conventions/${conventionSlug}/meetups/${meetupSlugOrId}`;
              return;
            }
            toggleLikePhoto.mutate({ photoId: activePhoto.id, albumId: activePhoto.album });
          }}
          title={activePhoto.is_liked ? 'Liked' : 'Like Photo'}
          ariaLabel={activePhoto.is_liked ? 'Liked' : 'Like Photo'}
          className="h-9 px-3"
        />
      )}
    />
  );
}
