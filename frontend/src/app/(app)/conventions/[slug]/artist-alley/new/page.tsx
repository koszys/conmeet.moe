import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth';
import { ArtistUploadForm } from '@/features/artist-alley';

export const metadata: Metadata = {
  title: 'Add Artist Booth',
  description: 'Add your Artist Alley booth, table number, and merch previews.',
};

export default async function NewArtistPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <RequireAuth>
      <ArtistUploadForm conventionSlug={slug} />
    </RequireAuth>
  );
}
