'use client';

import { ConfirmDeleteModal } from '@/shared/components/ui';
import { useDeleteArtist } from '../../api';

export interface DeleteArtistModalProps {
  artist: { id: number; name: string };
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteArtistModal({ artist, isOpen, onClose, onSuccess }: DeleteArtistModalProps) {
  const deleteMutation = useDeleteArtist();

  async function handleConfirm() {
    await deleteMutation.mutateAsync(artist.id);
    onSuccess();
  }

  return (
    <ConfirmDeleteModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={handleConfirm}
      itemName={artist.name}
      itemType="Artist Booth"
      isPending={deleteMutation.isPending}
      warningMessage={`Are you sure you want to delete "${artist.name}"? All uploaded merch and portfolio images for this booth will be permanently deleted.`}
    />
  );
}
