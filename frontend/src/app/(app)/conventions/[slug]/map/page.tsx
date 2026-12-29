import { Suspense } from 'react';
import { MikuLoader } from '@/shared/components/miku';
import { InteractiveVenueMap } from '@/features/conventions/components/map/InteractiveVenueMap';

export default async function ConventionMapPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  return (
    <Suspense
      fallback={
        <main className="flex min-h-[60vh] w-full flex-1 items-center justify-center px-4 py-16">
          <MikuLoader message="Loading venue maps..." size="lg" />
        </main>
      }
    >
      <InteractiveVenueMap slug={slug} />
    </Suspense>
  );
}
