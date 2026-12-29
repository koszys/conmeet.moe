'use client';

import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { CONBLOCK_SECONDARY } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';

export function ViewOnVenueMapButton({
  slug,
  mapId,
  pinId,
  className,
}: {
  slug: string;
  mapId: number;
  pinId?: number | null;
  className?: string;
}) {
  const href = pinId
    ? `/conventions/${slug}/map?map=${mapId}&pin=${pinId}`
    : `/conventions/${slug}/map?map=${mapId}`;

  return (
    <Link
      href={href}
      className={cn(
        CONBLOCK_SECONDARY,
        'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold tracking-wider uppercase',
        className
      )}
    >
      <MapPin className="h-3.5 w-3.5 shrink-0" />
      View on Map
    </Link>
  );
}
