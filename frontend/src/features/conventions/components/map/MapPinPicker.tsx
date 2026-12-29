'use client';

import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { CONBLOCK_PRIMARY, CONBLOCK_SECONDARY } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';

import { useConvention } from '../../data/api';
import type { ConventionMapPinType } from '../../types';

export interface MapPinDraft {
  map_id: number;
  x_percent: number;
  y_percent: number;
}

const PIN_BG: Record<ConventionMapPinType, string> = {
  artist: 'bg-accent',
  meetup: 'bg-accent-pop',
  freebie: 'bg-emerald-500',
  landmark: 'bg-zinc-800',
};

export function MapPinPicker({
  conventionSlug,
  pinType,
  value,
  onChange,
  className,
}: {
  conventionSlug: string;
  pinType: Exclude<ConventionMapPinType, 'landmark'>;
  value: MapPinDraft | null;
  onChange: (next: MapPinDraft | null) => void;
  className?: string;
}) {
  const { data: convention } = useConvention(conventionSlug);
  const maps = convention?.maps ?? [];
  const [activeMapId, setActiveMapId] = useState<number | null>(null);

  if (maps.length === 0) return null;

  const resolvedMapId = activeMapId ?? value?.map_id ?? maps[0].id;
  const activeMap = maps.find((m) => m.id === resolvedMapId) ?? maps[0];

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    onChange({
      map_id: activeMap.id,
      x_percent: Number(Math.min(100, Math.max(0, x)).toFixed(2)),
      y_percent: Number(Math.min(100, Math.max(0, y)).toFixed(2)),
    });
  };

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-xs font-bold tracking-wider uppercase">
            Pin on Map <span className="font-normal text-zinc-500">(optional)</span>
          </p>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
            Click anywhere on the map to place your pin.
          </p>
        </div>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold uppercase'
            )}
          >
            <X className="h-3 w-3" />
            Clear pin
          </button>
        )}
      </div>

      {maps.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select map floor">
          {maps.map((m) => {
            const isActive = m.id === activeMap.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveMapId(m.id)}
                className={cn(
                  isActive ? CONBLOCK_PRIMARY : CONBLOCK_SECONDARY,
                  'px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase'
                )}
              >
                {m.title}
              </button>
            );
          })}
        </div>
      )}

      <div className="border-ink relative flex justify-center overflow-hidden border-2 bg-zinc-100 dark:bg-zinc-950">
        <div
          onClick={handleImageClick}
          role="button"
          tabIndex={0}
          aria-label={`Click to place pin on ${activeMap.title}`}
          className="relative inline-block cursor-crosshair select-none"
        >
          <img
            src={activeMap.image}
            alt={activeMap.title}
            draggable={false}
            className="block max-h-[360px] w-auto max-w-full object-contain"
          />
          {value && value.map_id === activeMap.id && (
            <span
              style={{
                left: `${value.x_percent}%`,
                top: `${value.y_percent}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className={cn(
                'border-ink pointer-events-none absolute flex h-7 w-7 items-center justify-center rounded-full border-2 text-white shadow-[2px_2px_0_var(--ink)]',
                PIN_BG[pinType]
              )}
            >
              <MapPin className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>

      {value && (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Pinned on{' '}
          <span className="font-semibold">
            {maps.find((m) => m.id === value.map_id)?.title ?? 'map'}
          </span>{' '}
          ({value.x_percent}%, {value.y_percent}%)
        </p>
      )}
    </div>
  );
}
