'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useMeetups } from '@/features/meetups';
import { MikuLoader } from '@/shared/components/miku';
import { CloseButton, CONBLOCK_PRIMARY, CONBLOCK_SECONDARY } from '@/shared/components/ui';
import { useHorizontalScrollAffordance } from '@/shared/hooks';
import { parseDate } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/utils';

import type { ConventionMapPin, ConventionMapPinType } from '../../types';
import { useConvention } from '../../data/api';
import { ViewOnMapButton } from '../links';

const PIN_STYLES: Record<ConventionMapPinType, { label: string; bg: string }> = {
  artist: { label: 'Artist Booth', bg: 'bg-accent' },
  meetup: { label: 'Meetup', bg: 'bg-accent-pop' },
  freebie: { label: 'Freebie', bg: 'bg-emerald-500' },
  landmark: { label: 'Landmark', bg: 'bg-zinc-800 dark:bg-zinc-200 dark:text-zinc-900' },
};

function getPinHref(slug: string, pin: ConventionMapPin): string | null {
  if (!pin.target_id) return null;
  if (pin.pin_type === 'artist') return `/conventions/${slug}/artist-alley/${pin.target_id}`;
  if (pin.pin_type === 'meetup') return `/conventions/${slug}/meetups/${pin.target_id}`;
  if (pin.pin_type === 'freebie') return `/conventions/${slug}/freebies?freebie=${pin.target_id}`;
  return null;
}

interface PinCluster {
  key: string;
  x: number;
  y: number;
  pins: ConventionMapPin[];
}

function clusterPins(pins: ConventionMapPin[], scale: number): PinCluster[] {
  if (pins.length <= 1) {
    return pins.map((pin) => ({
      key: `pin-${pin.id}`,
      x: pin.x_percent,
      y: pin.y_percent,
      pins: [pin],
    }));
  }

  const threshold = Math.max(2.5, 8 / scale);
  const clusters: PinCluster[] = [];

  for (const pin of pins) {
    let matched: PinCluster | undefined;
    for (const c of clusters) {
      if (Math.hypot(pin.x_percent - c.x, pin.y_percent - c.y) <= threshold) {
        matched = c;
        break;
      }
    }
    if (matched) {
      const n = matched.pins.length;
      matched.x = (matched.x * n + pin.x_percent) / (n + 1);
      matched.y = (matched.y * n + pin.y_percent) / (n + 1);
      matched.pins.push(pin);
    } else {
      clusters.push({
        key: `cluster-${pin.id}`,
        x: pin.x_percent,
        y: pin.y_percent,
        pins: [pin],
      });
    }
  }

  // Merge any clusters whose centroids shifted too close together
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < clusters.length; i++) {
      for (let j = i + 1; j < clusters.length; j++) {
        const a = clusters[i];
        const b = clusters[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= threshold) {
          const total = a.pins.length + b.pins.length;
          a.x = (a.x * a.pins.length + b.x * b.pins.length) / total;
          a.y = (a.y * a.pins.length + b.y * b.pins.length) / total;
          a.pins.push(...b.pins);
          clusters.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  return clusters;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;
const ZOOM_STEP = 0.5;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function InteractiveVenueMap({ slug }: { slug: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: convention, isLoading, isError, refetch } = useConvention(slug);

  const maps = convention?.maps ?? [];
  const paramMapId = Number(searchParams.get('map'));
  const paramPinId = Number(searchParams.get('pin'));
  const activeMap = maps.find((m) => m.id === paramMapId) ?? maps[0] ?? null;
  const pins = activeMap?.pins ?? [];

  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedPinId, setSelectedPinId] = useState<number | null>(
    Number.isFinite(paramPinId) && paramPinId > 0 ? paramPinId : null
  );
  const [selectedClusterPins, setSelectedClusterPins] = useState<ConventionMapPin[] | null>(null);
  const [clusterSearch, setClusterSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | ConventionMapPinType>('all');
  const [selectedDay, setSelectedDay] = useState<string | undefined>(undefined);
  const [showPins, setShowPins] = useState(true);
  const { data: meetupsData } = useMeetups({ conventionSlug: slug, page_size: 100 });

  const conventionDays = useMemo(() => {
    if (!convention?.starts_at || !convention?.ends_at) return [];
    try {
      const start = parseDate(convention.starts_at);
      const end = parseDate(convention.ends_at);
      const days: { dateStr: string; label: string }[] = [];
      const current = new Date(start);
      let count = 0;
      while (current <= end && count < 14) {
        days.push({
          dateStr: format(current, 'yyyy-MM-dd'),
          label: format(current, 'EEE, MMM d'),
        });
        current.setDate(current.getDate() + 1);
        count++;
      }
      return days;
    } catch {
      return [];
    }
  }, [convention?.starts_at, convention?.ends_at]);

  const meetupIdsForDay = useMemo(() => {
    if (!selectedDay || !meetupsData?.results) return null;
    const ids = new Set<number>();
    for (const m of meetupsData.results) {
      if (m.starts_at && format(new Date(m.starts_at), 'yyyy-MM-dd') === selectedDay) {
        ids.add(m.id);
      }
    }
    return ids;
  }, [selectedDay, meetupsData?.results]);

  const filteredPins = pins.filter((p) => {
    if (activeFilter !== 'all' && p.pin_type !== activeFilter) return false;
    if (selectedDay && p.pin_type === 'meetup' && meetupIdsForDay) {
      return p.target_id !== null && meetupIdsForDay.has(p.target_id);
    }
    return true;
  });
  const clusters = showPins ? clusterPins(filteredPins, scale) : [];
  const selectedPin = showPins ? (pins.find((p) => p.id === selectedPinId) ?? null) : null;

  const viewportRef = useRef<HTMLDivElement>(null);
  const mapImageRef = useRef<HTMLImageElement>(null);
  const { ref: dayPillsRef, maskStyle: dayPillsMaskStyle } = useHorizontalScrollAffordance();
  const { ref: floorTabsRef, maskStyle: floorTabsMaskStyle } = useHorizontalScrollAffordance();
  const { ref: typeFiltersRef, maskStyle: typeFiltersMaskStyle } = useHorizontalScrollAffordance();
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{ dist: number; scale: number } | null>(null);
  const didAutoZoomRef = useRef<string | null>(null);

  const clampTranslate = useCallback((next: { x: number; y: number }, targetScale: number) => {
    if (targetScale <= 1) return { x: 0, y: 0 };
    const el = viewportRef.current;
    if (!el) return next;
    const maxX = ((el.clientWidth || 0) * (targetScale - 1)) / 2;
    const maxY = ((el.clientHeight || 0) * (targetScale - 1)) / 2;
    return {
      x: clamp(next.x, -maxX, maxX),
      y: clamp(next.y, -maxY, maxY),
    };
  }, []);

  const resetView = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const handleSelectMap = (mapId: number) => {
    resetView();
    setSelectedPinId(null);
    setSelectedClusterPins(null);
    setClusterSearch('');
    const params = new URLSearchParams(searchParams.toString());
    params.set('map', String(mapId));
    params.delete('pin');
    router.replace(`/conventions/${slug}/map?${params.toString()}`, { scroll: false });
  };

  const handleZoomBy = useCallback(
    (delta: number) => {
      setScale((prev) => {
        const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
        setTranslate((t) => clampTranslate(t, next));
        return next;
      });
    },
    [clampTranslate]
  );

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
    const rect = viewportRef.current?.getBoundingClientRect();
    const offsetX = rect ? e.clientX - (rect.left + rect.width / 2) : 0;
    const offsetY = rect ? e.clientY - (rect.top + rect.height / 2) : 0;

    setScale((prev) => {
      const next = clamp(prev * factor, MIN_SCALE, MAX_SCALE);
      const ratio = next / prev;
      setTranslate((t) =>
        clampTranslate(
          {
            x: t.x - offsetX * (ratio - 1),
            y: t.y - offsetY * (ratio - 1),
          },
          next
        )
      );
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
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

    if (pointersRef.current.size === 1 && scale > 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      setTranslate((t) => clampTranslate({ x: t.x + dx, y: t.y + dy }, scale));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
  };

  const toggleFullscreen = async () => {
    const el = viewportRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen errors on unsupported browsers
    }
  };

  useEffect(() => {
    if (!paramPinId || !Number.isFinite(paramPinId) || paramPinId <= 0 || !activeMap) return;
    const targetKey = `${activeMap.id}:${paramPinId}`;
    if (didAutoZoomRef.current === targetKey) return;
    const targetPin = activeMap.pins?.find((p) => p.id === paramPinId);
    if (!targetPin) return;

    didAutoZoomRef.current = targetKey;
    const targetScale = 2.0;
    const el = viewportRef.current;
    const img = mapImageRef.current;
    const imgWidth = img?.clientWidth || el?.clientWidth || 0;
    const imgHeight = img?.clientHeight || el?.clientHeight || 0;
    const canPanX = el ? imgWidth * targetScale > el.clientWidth : true;
    const offsetX = canPanX ? ((50 - targetPin.x_percent) / 100) * imgWidth * targetScale : 0;
    const offsetY = ((50 - targetPin.y_percent) / 100) * imgHeight * targetScale;
    setScale(targetScale);
    setTranslate(clampTranslate({ x: offsetX, y: offsetY }, targetScale));
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [paramPinId, activeMap, clampTranslate]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomBy(ZOOM_STEP);
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomBy(-ZOOM_STEP);
      } else if (e.key === '0' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetView();
      } else if (e.key === 'Escape') {
        setSelectedPinId(null);
        setSelectedClusterPins(null);
        setClusterSearch('');
      } else if (scale > 1) {
        const step = 60;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setTranslate((t) => clampTranslate({ x: t.x + step, y: t.y }, scale));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setTranslate((t) => clampTranslate({ x: t.x - step, y: t.y }, scale));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setTranslate((t) => clampTranslate({ x: t.x, y: t.y + step }, scale));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setTranslate((t) => clampTranslate({ x: t.x, y: t.y - step }, scale));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scale, handleZoomBy, resetView, clampTranslate]);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] w-full items-center justify-center py-16">
        <MikuLoader message="Loading venue maps..." size="lg" />
      </div>
    );
  }

  if (isError || !convention) {
    return (
      <div className="flex w-full flex-col items-center px-6 py-24 text-center">
        <h1 className="font-display text-2xl tracking-wide uppercase">
          could not load venue maps!
        </h1>
        <button
          type="button"
          onClick={() => void refetch()}
          className={cn(CONBLOCK_PRIMARY, 'mt-6 px-5 py-2.5')}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 md:px-6">
      <div className="border-ink flex flex-col justify-between gap-3 border-b-2 pb-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl tracking-wide uppercase sm:text-3xl">Venue Maps</h1>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
            Floor plans for {convention.name}. Scroll or pinch to zoom, drag to pan.
          </p>
        </div>
        {convention.map_url && <ViewOnMapButton url={convention.map_url} />}
      </div>

      {maps.length === 0 ? (
        <div className="border-ink/40 flex flex-col items-center justify-center border-2 border-dashed bg-zinc-50/50 px-6 py-16 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
          <p className="font-display text-sm tracking-wide uppercase">No floor maps uploaded yet</p>
          <p className="mt-2 max-w-md text-xs text-zinc-600 dark:text-zinc-300">
            Venue maps for {convention.name} haven&apos;t been uploaded yet.
          </p>
          {convention.map_url && (
            <div className="mt-5">
              <ViewOnMapButton url={convention.map_url} />
            </div>
          )}
        </div>
      ) : (
        <>
          {maps.length > 1 && (
            <div
              ref={floorTabsRef}
              style={floorTabsMaskStyle}
              className="flex scrollbar-none flex-nowrap gap-2 overflow-x-auto pr-2 pb-0.5 sm:flex-wrap sm:pr-0"
              role="tablist"
              aria-label="Convention map floors"
            >
              {maps.map((m) => {
                const isActive = m.id === activeMap?.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectMap(m.id)}
                    className={cn(
                      isActive ? CONBLOCK_PRIMARY : CONBLOCK_SECONDARY,
                      'shrink-0 cursor-pointer px-3.5 py-1.5 text-xs font-bold tracking-wider whitespace-nowrap uppercase'
                    )}
                  >
                    {m.title}
                  </button>
                );
              })}
            </div>
          )}

          {pins.length > 0 && (
            <div
              ref={typeFiltersRef}
              style={typeFiltersMaskStyle}
              className="flex scrollbar-none flex-nowrap items-center gap-1.5 overflow-x-auto pr-2 pb-0.5 sm:flex-wrap sm:pr-0"
              aria-label="Filter map pins"
            >
              <button
                type="button"
                aria-pressed={showPins}
                onClick={() => {
                  setShowPins((prev) => {
                    if (prev) setSelectedPinId(null);
                    return !prev;
                  });
                }}
                className={cn(
                  showPins ? CONBLOCK_SECONDARY : CONBLOCK_PRIMARY,
                  'inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold tracking-wider whitespace-nowrap uppercase'
                )}
              >
                {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPins ? 'Hide Pins' : 'Show Pins'}
              </button>
              {showPins &&
                (['all', 'artist', 'meetup', 'freebie', 'landmark'] as const).map((type) => {
                  const isActive = activeFilter === type;
                  const count =
                    type === 'all' ? pins.length : pins.filter((p) => p.pin_type === type).length;
                  if (type !== 'all' && count === 0) return null;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => {
                        setActiveFilter(type);
                        setSelectedPinId(null);
                      }}
                      className={cn(
                        isActive ? CONBLOCK_PRIMARY : CONBLOCK_SECONDARY,
                        'shrink-0 cursor-pointer px-2.5 py-1 text-[11px] font-bold tracking-wider whitespace-nowrap uppercase'
                      )}
                    >
                      {type === 'all' ? 'All' : PIN_STYLES[type].label} ({count})
                    </button>
                  );
                })}
            </div>
          )}

          {showPins &&
            activeFilter === 'meetup' &&
            conventionDays.length > 0 &&
            pins.some((p) => p.pin_type === 'meetup') && (
              <div
                ref={dayPillsRef}
                style={dayPillsMaskStyle}
                className="flex scrollbar-none flex-nowrap items-center gap-1.5 overflow-x-auto pr-2 pb-0.5 sm:flex-wrap sm:pr-0"
                aria-label="Filter meetups by day"
              >
                <span className="font-display inline-flex shrink-0 items-center gap-1 text-[11px] font-bold tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                  <Calendar className="h-3.5 w-3.5" />
                  Day:
                </span>
                <button
                  type="button"
                  aria-pressed={!selectedDay}
                  onClick={() => setSelectedDay(undefined)}
                  className={cn(
                    !selectedDay ? CONBLOCK_PRIMARY : CONBLOCK_SECONDARY,
                    'shrink-0 cursor-pointer px-2.5 py-1 text-[11px] font-bold tracking-wider whitespace-nowrap uppercase'
                  )}
                >
                  All Days
                </button>
                {conventionDays.map((day) => {
                  const isActive = selectedDay === day.dateStr;
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setSelectedDay(day.dateStr)}
                      className={cn(
                        isActive ? CONBLOCK_PRIMARY : CONBLOCK_SECONDARY,
                        'shrink-0 cursor-pointer px-2.5 py-1 text-[11px] font-bold tracking-wider whitespace-nowrap uppercase'
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            )}

          {activeMap && (
            <section className="space-y-2.5">
              <div
                ref={viewportRef}
                className={cn(
                  'border-ink relative w-full overflow-hidden border-2 bg-zinc-100 shadow-[4px_4px_0_var(--ink)] dark:bg-zinc-950',
                  isFullscreen ? 'h-screen w-screen' : 'h-[65vh] min-h-[380px] sm:h-[72vh]'
                )}
              >
                {/* Controls */}
                <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleZoomBy(-ZOOM_STEP)}
                    disabled={scale <= MIN_SCALE}
                    aria-label="Zoom out"
                    className={cn(
                      CONBLOCK_SECONDARY,
                      'inline-flex h-8 w-8 items-center justify-center p-0 disabled:opacity-40'
                    )}
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleZoomBy(ZOOM_STEP)}
                    disabled={scale >= MAX_SCALE}
                    aria-label="Zoom in"
                    className={cn(
                      CONBLOCK_SECONDARY,
                      'inline-flex h-8 w-8 items-center justify-center p-0 disabled:opacity-40'
                    )}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={resetView}
                    aria-label="Reset zoom"
                    className={cn(
                      CONBLOCK_SECONDARY,
                      'inline-flex h-8 w-8 items-center justify-center p-0'
                    )}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleFullscreen()}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    className={cn(
                      CONBLOCK_SECONDARY,
                      'inline-flex h-8 w-8 items-center justify-center p-0'
                    )}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Zoom level pill */}
                <div className="border-ink pointer-events-none absolute bottom-3 left-3 z-10 border-2 bg-white/90 px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-900/90">
                  {Math.round(scale * 100)}%
                </div>

                {/* Pan/Zoom canvas */}
                <div
                  onWheel={handleWheel}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  onDoubleClick={() => (scale > 1 ? resetView() : handleZoomBy(1))}
                  onClick={() => {
                    if (scale === 1) handleZoomBy(1);
                  }}
                  className={cn(
                    'flex h-full w-full touch-none items-center justify-center select-none',
                    scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                  )}
                >
                  <div
                    style={{
                      transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
                    }}
                    className="relative inline-block max-h-full max-w-full transition-transform duration-75 ease-out will-change-transform"
                  >
                    <img
                      ref={mapImageRef}
                      src={activeMap.image}
                      alt={`${convention.name} — ${activeMap.title}`}
                      draggable={false}
                      loading="eager"
                      className="block max-h-[65vh] max-w-full object-contain sm:max-h-[72vh]"
                    />
                    {clusters.map((cluster) => {
                      if (cluster.pins.length > 1) {
                        const containsSelected = selectedPin
                          ? cluster.pins.some((p) => p.id === selectedPin.id)
                          : selectedClusterPins
                            ? cluster.pins.some((p) =>
                                selectedClusterPins.some((sp) => sp.id === p.id)
                              )
                            : false;
                        return (
                          <button
                            key={cluster.key}
                            type="button"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPinId(null);
                              setSelectedClusterPins(cluster.pins);
                            }}
                            style={{
                              left: `${cluster.x}%`,
                              top: `${cluster.y}%`,
                              transform: `translate(-50%, -50%) scale(${1 / scale})`,
                            }}
                            aria-label={`${cluster.pins.length} pins — click to view list`}
                            className={cn(
                              'border-ink bg-accent absolute z-20 flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-full border-2 px-1 text-[10px] font-black text-white hover:brightness-110 sm:h-8 sm:min-w-8 sm:px-1.5 sm:text-xs',
                              containsSelected && 'ring-accent-pop ring-2 ring-offset-1'
                            )}
                          >
                            {cluster.pins.length}
                          </button>
                        );
                      }

                      const pin = cluster.pins[0];
                      const style = PIN_STYLES[pin.pin_type];
                      const isSelected = pin.id === selectedPin?.id;
                      return (
                        <button
                          key={pin.id}
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedClusterPins(null);
                            setSelectedPinId(pin.id);
                          }}
                          style={{
                            left: `${pin.x_percent}%`,
                            top: `${pin.y_percent}%`,
                            transform: `translate(-50%, -100%) scale(${1 / scale})`,
                          }}
                          aria-label={`${pin.label} (${style.label})`}
                          className={cn(
                            'border-ink absolute z-20 flex h-5 w-5 origin-bottom cursor-pointer items-center justify-center rounded-full border-2 text-white hover:ring-2 hover:ring-white hover:brightness-110 sm:h-7 sm:w-7',
                            style.bg,
                            isSelected && 'ring-accent-pop ring-2 ring-offset-1'
                          )}
                        >
                          <MapPin className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected cluster list card */}
                {selectedClusterPins && !selectedPin && (
                  <div className="border-ink absolute right-3 bottom-12 left-3 z-20 flex max-h-56 flex-col border-2 bg-white p-3 shadow-[3px_3px_0_var(--ink)] sm:bottom-3 sm:left-auto sm:w-full sm:max-w-xs dark:bg-zinc-900">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold tracking-wider text-zinc-900 uppercase dark:text-white">
                        {selectedClusterPins.length} Pins Here
                      </span>
                      <CloseButton
                        onClose={() => {
                          setSelectedClusterPins(null);
                          setClusterSearch('');
                        }}
                        size="sm"
                        aria-label="Close pin list"
                        className="shrink-0"
                      />
                    </div>
                    {selectedClusterPins.length > 6 && (
                      <input
                        type="search"
                        value={clusterSearch}
                        onChange={(e) => setClusterSearch(e.target.value)}
                        placeholder="Filter pins..."
                        className="border-ink focus:border-accent mb-2 w-full border-2 bg-zinc-50 px-2 py-1 text-xs text-zinc-900 outline-none dark:bg-zinc-800 dark:text-white"
                      />
                    )}
                    <div className="divide-y divide-zinc-200 overflow-y-auto dark:divide-zinc-700">
                      {[...selectedClusterPins]
                        .filter((pin) => {
                          const q = clusterSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            pin.label.toLowerCase().includes(q) ||
                            PIN_STYLES[pin.pin_type].label.toLowerCase().includes(q)
                          );
                        })
                        .sort((a, b) => {
                          const order: Record<ConventionMapPinType, number> = {
                            landmark: 0,
                            meetup: 1,
                            artist: 2,
                            freebie: 3,
                          };
                          return (
                            order[a.pin_type] - order[b.pin_type] || a.label.localeCompare(b.label)
                          );
                        })
                        .map((pin) => {
                          const style = PIN_STYLES[pin.pin_type];
                          return (
                            <button
                              key={pin.id}
                              type="button"
                              onClick={() => {
                                setSelectedClusterPins(null);
                                setClusterSearch('');
                                setSelectedPinId(pin.id);
                              }}
                              className="flex w-full cursor-pointer items-center gap-2 py-2 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800"
                            >
                              <span
                                className={cn(
                                  'border-ink h-2.5 w-2.5 shrink-0 rounded-full border',
                                  style.bg
                                )}
                              />
                              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-900 dark:text-white">
                                {pin.label}
                              </span>
                              <span className="shrink-0 text-[10px] font-medium text-zinc-600 uppercase dark:text-zinc-200">
                                {style.label}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Selected pin card */}
                {selectedPin && (
                  <div className="border-ink absolute right-3 bottom-12 left-3 z-20 flex items-start gap-3 border-2 bg-white p-3 shadow-[3px_3px_0_var(--ink)] sm:bottom-3 sm:left-auto sm:w-full sm:max-w-xs dark:bg-zinc-900">
                    <div className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'border-ink inline-block border px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-white uppercase',
                          PIN_STYLES[selectedPin.pin_type].bg
                        )}
                      >
                        {PIN_STYLES[selectedPin.pin_type].label}
                      </span>
                      <p className="font-display mt-1 truncate text-xs font-bold tracking-wide uppercase">
                        {selectedPin.label}
                      </p>
                      {getPinHref(slug, selectedPin) && (
                        <Link
                          href={getPinHref(slug, selectedPin)!}
                          className="text-accent hover:text-accent-pop mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase dark:hover:text-[#ff5ea9]"
                        >
                          View details
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                    <CloseButton
                      onClose={() => setSelectedPinId(null)}
                      size="sm"
                      aria-label="Close pin details"
                      className="shrink-0"
                    />
                  </div>
                )}
              </div>

              {(activeMap.attribution || activeMap.source_url) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                  <span>{activeMap.attribution || `Map: ${activeMap.title}`}</span>
                  {activeMap.source_url && (
                    <a
                      href={activeMap.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent hover:text-accent-pop inline-flex items-center gap-1 font-semibold underline decoration-dotted underline-offset-4 dark:hover:text-[#ff5ea9]"
                    >
                      Source map
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
