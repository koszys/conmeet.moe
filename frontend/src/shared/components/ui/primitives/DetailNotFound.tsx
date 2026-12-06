import Link from 'next/link';
import { CONBLOCK_PRIMARY } from '../actions/Button';
import { cn } from '@/shared/lib/utils';

export interface DetailNotFoundProps {
  title: string;
  description: string;
  backHref: string;
  backLabel: string;
  className?: string;
}

export function DetailNotFound({
  title,
  description,
  backHref,
  backLabel,
  className,
}: DetailNotFoundProps) {
  return (
    <div className={cn('mx-auto max-w-4xl px-4 py-12 text-center sm:px-6', className)}>
      <div className="border-ink inline-block border-2 bg-white p-8 shadow-[6px_6px_0_var(--ink)] dark:bg-zinc-900">
        <h2 className="font-display text-xl font-bold uppercase">{title}</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{description}</p>
        <div className="mt-6">
          <Link
            href={backHref}
            className={cn(CONBLOCK_PRIMARY, 'inline-flex items-center px-4 py-2')}
          >
            {backLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
