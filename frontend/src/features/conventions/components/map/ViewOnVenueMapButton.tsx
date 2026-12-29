'use client';

import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { CONBLOCK_SECONDARY } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';

export function ViewOnVenueMapButton({
  slug,
  mapId,
  pinId,
  variant = 'responsive',
  className,
}: {
  slug: string;
  mapId: number;
  pinId?: number | null;
  variant?: 'responsive' | 'full' | 'icon';
  className?: string;
}) {
  const href = pinId
    ? `/conventions/${slug}/map?map=${mapId}&pin=${pinId}`
    : `/conventions/${slug}/map?map=${mapId}`;

  return (
    <Link
      href={href}
      title="View on Map"
      aria-label="View on Map"
      className={cn(
        CONBLOCK_SECONDARY,
        'inline-flex shrink-0 items-center justify-center gap-1.5 text-xs font-bold tracking-wider uppercase',
        variant === 'responsive' && 'h-10 w-10 p-0 sm:w-auto sm:px-4',
        variant === 'full' && 'h-8 px-2.5 sm:h-9 sm:px-3',
        variant === 'icon' && 'h-8 w-8 p-0',
        className
      )}
    >
      <MapPin className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
      {variant === 'responsive' && <span className="hidden sm:inline">View on Map</span>}
      {variant === 'full' && <span>View on Map</span>}
    </Link>
  );
}
