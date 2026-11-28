import { MikuLoader } from '@/shared/components/miku';

export default function ArtistAlleyLoading() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center py-16">
      <MikuLoader message="Loading Artist Alley..." size="lg" />
    </div>
  );
}
