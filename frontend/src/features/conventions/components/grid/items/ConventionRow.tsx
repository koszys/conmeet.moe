import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { formatDateRange, parseDate } from '@/shared/lib/dates';
import type { Convention, ConventionPhase } from '../../../types';
import { cn } from '@/shared/lib/utils';
import { ConventionExternalLinks } from '../../links/ConventionExternalLinks';

const STAMP: Record<ConventionPhase, string> = {
  now: 'now!',
  soon: 'soon!',
  up: 'up!',
  past: 'ended',
};

export function ConventionRow({
  convention,
  phase,
}: {
  convention: Convention;
  phase: ConventionPhase;
}) {
  const month = format(parseDate(convention.starts_at), 'MMM').toUpperCase();
  const location = [convention.venue_name, convention.city].filter(Boolean).join(', ');

  return (
    <article
      className={cn(
        'group border-ink hover:bg-accent-soft/50 border-b-2 border-dashed px-2 py-6 transition-colors md:px-4 dark:hover:bg-zinc-900/40',
        phase === 'past' && 'opacity-80 hover:opacity-100'
      )}
    >
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 md:grid-cols-[5rem_1fr_auto] md:gap-x-6">
        <div className="border-ink flex h-14 items-center justify-center rounded-none border-2 bg-white px-3 shadow-[3px_3px_0_var(--ink)] dark:bg-zinc-900">
          <span className="font-display text-xs font-bold tracking-wide text-zinc-900 dark:text-white">
            {month}
          </span>
        </div>

        <div className="min-w-0">
          <Link href={`/conventions/${convention.slug}`} className="group/title inline-block">
            <h3 className="font-display group-hover:text-accent-pop group-hover/title:text-accent-pop dark:group-hover:text-accent-pop dark:group-hover/title:text-accent-pop text-base tracking-wide uppercase transition-colors md:text-xl">
              {convention.name}
              {phase !== 'past' && <span className="text-accent-pop ml-2">!</span>}
            </h3>
          </Link>
          <p className="text-accent mt-1 text-sm font-medium">
            {formatDateRange(convention.starts_at, convention.ends_at)}
          </p>
          {location && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-zinc-600 dark:text-zinc-300">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span>{location}</span>
            </p>
          )}
        </div>

        <div className="col-span-2 flex flex-row items-center justify-between gap-4 md:col-span-1 md:flex-col md:items-end">
          <span
            className={cn(
              'font-display border-ink -rotate-6 rounded-[2px] border-2 px-3.5 py-1 text-[11px] tracking-wide uppercase shadow-[2px_2px_0_var(--ink)]',
              phase === 'now' && 'bg-accent-pop text-white',
              phase === 'soon' && 'bg-accent text-white dark:text-zinc-950',
              phase === 'up' && 'text-ink bg-white dark:bg-zinc-900 dark:text-zinc-100',
              phase === 'past' &&
                'border-zinc-400 bg-zinc-200 text-zinc-600 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
            )}
          >
            {STAMP[phase]}
          </span>
          <div className="flex items-center gap-2">
            <ConventionExternalLinks
              websiteUrl={convention.website_url}
              mapUrl={convention.map_url}
              variant="icon"
            />
            <Link
              href={`/conventions/${convention.slug}`}
              aria-label={`View ${convention.name} page`}
              title="View convention"
              className="border-ink text-ink hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop inline-flex h-9 w-9 cursor-pointer touch-manipulation items-center justify-center border-2 bg-white shadow-[1px_1px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none dark:bg-zinc-900 dark:text-zinc-100"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
