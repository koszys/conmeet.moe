import type { Metadata } from 'next';
import { ArtistDetailView } from '@/features/artist-alley';

export const metadata: Metadata = {
  title: 'Artist Booth',
  description: 'View artist booth details, table number, merch gallery, and comments.',
};

export default async function ArtistDetailPage({
  params,
}: {
  params: Promise<{ slug: string; artistId: string }>;
}) {
  const { slug, artistId } = await params;

  return <ArtistDetailView conventionSlug={slug} artistId={artistId} />;
}
