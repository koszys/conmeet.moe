import type { Metadata } from 'next';
import { BrandMark } from '@/shared/components/brand/BrandMark';
import { MikuGif, SpinBackdrop } from '@/shared/components/miku';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Under Maintenance | conmeet.moe',
  description: 'conmeet.moe is temporarily down for maintenance.',
};

export default function MaintenancePage() {
  return (
    <div className="relative flex min-h-screen w-full flex-1 flex-col items-center justify-center gap-6 overflow-hidden px-4 py-12 text-center">
      <SpinBackdrop />

      <div className="group relative z-10 flex items-center gap-3">
        <span className="font-display text-ink text-xl font-bold tracking-tight sm:text-2xl dark:text-white">
          conmeet<span className="text-accent">.moe</span>
        </span>
        <BrandMark size="sm" className="gap-2" withSparkles />
      </div>

      <div className="border-ink relative z-10 w-full max-w-md border-2 bg-white/90 p-8 shadow-[6px_6px_0_var(--ink)] backdrop-blur-sm sm:p-12 dark:bg-zinc-900/90">
        <div className="mb-6 flex justify-center">
          <MikuGif size="lg" variant="framed" speech="Backstage tuning!" speechPosition="top" />
        </div>

        <span className="border-ink bg-accent-pop font-display inline-block border-2 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-white uppercase shadow-[2px_2px_0_var(--ink)]">
          Maintenance
        </span>

        <h1 className="font-display mt-4 text-2xl font-bold tracking-wide uppercase sm:text-3xl">
          Back Soon
        </h1>

        <p className="mt-3 text-xs leading-relaxed text-zinc-600 sm:text-sm dark:text-zinc-300">
          conmeet.moe is currently down for quick maintenance and updates. Come back later!
        </p>
      </div>
    </div>
  );
}
