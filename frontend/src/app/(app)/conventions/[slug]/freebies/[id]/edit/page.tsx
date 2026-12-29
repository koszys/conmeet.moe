'use client';

import { useParams } from 'next/navigation';
import { RequireAuth } from '@/features/auth';
import { MikuLoader } from '@/shared/components/miku';
import { DetailNotFound } from '@/shared/components/ui';
import { useFreebies } from '@/features/freebies/api';
import { EditFreebieForm } from '@/features/freebies/components/form/EditFreebieForm';

export default function EditFreebiePage() {
  const params = useParams<{ slug: string; id: string }>();
  const slug = params.slug;
  const freebieId = Number(params.id);

  const { data: freebiesData, isLoading } = useFreebies({
    convention: slug,
    page_size: 100,
  });
  const freebie = freebiesData?.results?.find((f) => f.id === freebieId) ?? null;

  return (
    <RequireAuth>
      <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        {isLoading ? (
          <div className="flex min-h-[40vh] items-center justify-center py-12">
            <MikuLoader message="Loading freebie..." size="lg" />
          </div>
        ) : !freebie ? (
          <DetailNotFound
            title="Freebie Not Found"
            description="This freebie does not exist or could not be loaded."
            backHref={`/conventions/${slug}/freebies`}
            backLabel="Back to Freebies"
          />
        ) : (
          <EditFreebieForm freebie={freebie} conventionSlug={slug} />
        )}
      </main>
    </RequireAuth>
  );
}
