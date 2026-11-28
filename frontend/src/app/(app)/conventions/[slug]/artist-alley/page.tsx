import type { Metadata } from 'next';
import { ArtistAlleyView } from '@/features/artist-alley';

export const metadata: Metadata = {
  title: 'Artist Alley',
  description: 'Browse artist booths, table numbers, and merch previews for this convention.',
};

export default async function ArtistAlleyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return <ArtistAlleyView conventionSlug={slug} />;
}
