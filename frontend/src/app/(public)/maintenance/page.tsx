import type { Metadata } from 'next';
import { MikuGif } from '@/shared/components/miku';

export const metadata: Metadata = {
  title: 'Under Maintenance | conmeet.moe',
  description: 'conmeet.moe is temporarily down for maintenance.',
};

export default function MaintenancePage() {
  return (
    <div className="flex min-h-[70vh] w-full flex-col items-center justify-center px-4 py-16 text-center">
      <div className="border-ink w-full max-w-md border-2 bg-white p-8 shadow-[6px_6px_0_var(--ink)] sm:p-12 dark:bg-zinc-900">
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
          conmeet.moe is currently down for quick maintenance and updates. Check back in a few
          minutes!
        </p>
      </div>
    </div>
  );
}
