'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MapPin, Minus, Plus, RotateCcw, X } from 'lucide-react';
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

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const ZOOM_STEP = 0.75;
const DRAG_THRESHOLD_PX = 5;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function MapPinPicker({
  conventionSlug,
  pinType,
  value,
  onChange,
  matchQuery,
  className,
}: {
  conventionSlug: string;
  pinType: Exclude<ConventionMapPinType, 'landmark'>;
  value: MapPinDraft | null;
  onChange: (next: MapPinDraft | null) => void;
  matchQuery?: string | Array<string | undefined | null>;
  className?: string;
}) {
  const { data: convention } = useConvention(conventionSlug);
  const maps = convention?.maps ?? [];
  const [activeMapId, setActiveMapId] = useState<number | null>(null);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });

  const imageWrapperRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const didDragRef = useRef(false);
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);

  const resetView = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const queryCandidates = (Array.isArray(matchQuery) ? matchQuery : [matchQuery])
    .map((q) => q?.trim().toLowerCase() ?? '')
    .filter((q) => q.length >= 2);
  const normalizedQuery = queryCandidates.join('|');
  const allPins =
    maps.length > 0 ? maps.flatMap((m) => (m.pins ?? []).map((pin) => ({ map: m, pin }))) : [];
  const isExactMatch = (label: string) => queryCandidates.includes(label.trim().toLowerCase());
  const isSubstringMatch = (label: string) => {
    const pinLabel = label.trim().toLowerCase();
    return (
      pinLabel.length >= 2 &&
      queryCandidates.some((q) => pinLabel.includes(q) || q.includes(pinLabel))
    );
  };
  const suggestedPin =
    queryCandidates.length > 0
      ? (allPins.find(({ pin }) => pin.pin_type === 'landmark' && isExactMatch(pin.label)) ??
        allPins.find(({ pin }) => isExactMatch(pin.label)) ??
        allPins.find(({ pin }) => pin.pin_type === 'landmark' && isSubstringMatch(pin.label)) ??
        allPins.find(({ pin }) => isSubstringMatch(pin.label)) ??
        null)
      : null;

  const lastAutoMatchedRef = useRef<string>('');
  useEffect(() => {
    if (!suggestedPin || value) return;
    const matchKey = `${suggestedPin.map.id}:${suggestedPin.pin.id}:${normalizedQuery}`;
    if (lastAutoMatchedRef.current === matchKey) return;
    lastAutoMatchedRef.current = matchKey;
    onChange({
      map_id: suggestedPin.map.id,
      x_percent: suggestedPin.pin.x_percent,
      y_percent: suggestedPin.pin.y_percent,
    });
  }, [suggestedPin, value, normalizedQuery, onChange]);

  if (maps.length === 0) return null;

  const resolvedMapId = activeMapId ?? value?.map_id ?? maps[0].id;
  const activeMap = maps.find((m) => m.id === resolvedMapId) ?? maps[0];

  const handleSelectMap = (mapId: number) => {
    setActiveMapId(mapId);
    resetView();
  };

  const handleZoomBy = (delta: number) => {
    setScale((prev) => {
      const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
      if (next === 1) setTranslate({ x: 0, y: 0 });
      return next;
    });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    setScale((prev) => {
      const next = clamp(prev * factor, MIN_SCALE, MAX_SCALE);
      if (next === 1) setTranslate({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      didDragRef.current = false;
    } else if (pointersRef.current.size === 2) {
      didDragRef.current = true;
      const [p1, p2] = Array.from(pointersRef.current.values());
      pinchStartRef.current = {
        dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
        scale,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointersRef.current.get(e.pointerId);
    if (!prev) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const [p1, p2] = Array.from(pointersRef.current.values());
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (pinchStartRef.current.dist > 0) {
        const nextScale = clamp(
          (dist / pinchStartRef.current.dist) * pinchStartRef.current.scale,
          MIN_SCALE,
          MAX_SCALE
        );
        setScale(nextScale);
        if (nextScale === 1) setTranslate({ x: 0, y: 0 });
      }
      return;
    }

    if (pointersRef.current.size === 1 && pointerDownPosRef.current) {
      const moved = Math.hypot(
        e.clientX - pointerDownPosRef.current.x,
        e.clientY - pointerDownPosRef.current.y
      );
      if (moved > DRAG_THRESHOLD_PX) {
        didDragRef.current = true;
      }
      if (scale > 1) {
        setTranslate((t) => ({ x: t.x + (e.clientX - prev.x), y: t.y + (e.clientY - prev.y) }));
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const shouldPlacePin = pointersRef.current.size === 1 && !didDragRef.current;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (shouldPlacePin && imageWrapperRef.current) {
      const rect = imageWrapperRef.current.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        onChange({
          map_id: activeMap.id,
          x_percent: Number(clamp(x, 0, 100).toFixed(2)),
          y_percent: Number(clamp(y, 0, 100).toFixed(2)),
        });
      }
    }
    if (pointersRef.current.size === 0) {
      pointerDownPosRef.current = null;
      didDragRef.current = false;
    }
  };

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-display text-xs font-bold tracking-wider uppercase">
            Pin on Map{' '}
            <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
          </p>
          <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
            Scroll or pinch to zoom, drag to pan, click to place your pin.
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

      {suggestedPin && (
        <button
          type="button"
          onClick={() => {
            setActiveMapId(suggestedPin.map.id);
            onChange({
              map_id: suggestedPin.map.id,
              x_percent: suggestedPin.pin.x_percent,
              y_percent: suggestedPin.pin.y_percent,
            });
          }}
          className={cn(
            CONBLOCK_SECONDARY,
            'inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase'
          )}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          Use existing pin: {suggestedPin.pin.label} ({suggestedPin.map.title})
        </button>
      )}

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
                onClick={() => handleSelectMap(m.id)}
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

      <div className="border-ink relative h-[360px] w-full overflow-hidden border-2 bg-zinc-100 sm:h-[420px] dark:bg-zinc-950">
        {/* Zoom controls */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleZoomBy(-ZOOM_STEP)}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex h-7 w-7 items-center justify-center p-0 disabled:opacity-40'
            )}
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomBy(ZOOM_STEP)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex h-7 w-7 items-center justify-center p-0 disabled:opacity-40'
            )}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label="Reset zoom"
            className={cn(
              CONBLOCK_SECONDARY,
              'inline-flex h-7 w-7 items-center justify-center p-0'
            )}
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        {/* Zoom level pill */}
        <div className="border-ink pointer-events-none absolute bottom-2.5 left-2.5 z-10 border-2 bg-white/90 px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-900/90">
          {Math.round(scale * 100)}%
        </div>

        <div
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={cn(
            'flex h-full w-full touch-none items-center justify-center select-none',
            scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
          )}
        >
          <div
            ref={imageWrapperRef}
            style={{
              transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
            }}
            className="relative inline-block max-h-full max-w-full transition-transform duration-75 ease-out will-change-transform"
          >
            <img
              src={activeMap.image}
              alt={activeMap.title}
              draggable={false}
              className="block max-h-[360px] w-auto max-w-full object-contain sm:max-h-[420px]"
            />
            {value && value.map_id === activeMap.id && (
              <span
                style={{
                  left: `${value.x_percent}%`,
                  top: `${value.y_percent}%`,
                  transform: `translate(-50%, -100%) scale(${1 / scale})`,
                }}
                className={cn(
                  'border-ink pointer-events-none absolute flex h-5 w-5 origin-bottom items-center justify-center rounded-full border-2 text-white shadow-[2px_2px_0_var(--ink)] sm:h-7 sm:w-7',
                  PIN_BG[pinType]
                )}
              >
                <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              </span>
            )}
          </div>
        </div>
      </div>

      {value && (
        <p className="text-[11px] text-zinc-600 dark:text-zinc-200">
          Pinned on{' '}
          <span className="font-semibold text-zinc-900 dark:text-white">
            {maps.find((m) => m.id === value.map_id)?.title ?? 'map'}
          </span>{' '}
          ({value.x_percent}%, {value.y_percent}%)
        </p>
      )}
    </div>
  );
}
