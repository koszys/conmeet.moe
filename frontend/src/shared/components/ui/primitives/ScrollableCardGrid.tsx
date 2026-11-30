'use client';

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useHorizontalScrollAffordance } from '@/shared/hooks';
import { cn } from '@/shared/lib/utils';

export interface ScrollableCardGridProps {
  count: number;
  minCountForSlider?: number;
  desktopColsClass?: string;
  fallbackGridClasses?: string;
  className?: string;
  children: ReactNode;
}

export function ScrollableCardGrid({
  count,
  minCountForSlider = 3,
  desktopColsClass = 'lg:grid-cols-3',
  fallbackGridClasses = 'gap-4 min-[550px]:grid-cols-2 sm:gap-5 lg:grid-cols-3',
  className,
  children,
}: ScrollableCardGridProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { maskStyle } = useHorizontalScrollAffordance({ ref: scrollRef });
  const [scrollState, setScrollState] = useState({
    canScroll: false,
    progress: 0,
    thumbPct: 40,
  });

  const isSliderEnabled = count >= minCountForSlider;

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || !isSliderEnabled) {
      setScrollState((prev) => (prev.canScroll ? { ...prev, canScroll: false } : prev));
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 2) {
      setScrollState((prev) => (prev.canScroll ? { ...prev, canScroll: false } : prev));
      return;
    }
    const thumbPct = Math.max((el.clientWidth / el.scrollWidth) * 100, 18);
    const progress = el.scrollLeft / maxScroll;
    setScrollState({ canScroll: true, progress, thumbPct });
  }, [isSliderEnabled]);

  useEffect(() => {
    updateScroll();
    window.addEventListener('resize', updateScroll);
    return () => window.removeEventListener('resize', updateScroll);
  }, [updateScroll]);

  const containerClass = isSliderEnabled
    ? cn(
        'grid grid-flow-col grid-rows-2 auto-cols-[min(260px,100%)] min-[550px]:auto-cols-[minmax(240px,calc(50%-0.5rem))] gap-4 overflow-x-auto scrollbar-none pr-1.5 pb-2 sm:gap-5 lg:grid-flow-row lg:grid-rows-none lg:auto-cols-auto lg:overflow-visible lg:pr-0 lg:pb-0',
        desktopColsClass
      )
    : cn('grid grid-cols-1', fallbackGridClasses);

  return (
    <div className={className}>
      <div
        ref={scrollRef}
        onScroll={updateScroll}
        style={isSliderEnabled && scrollState.canScroll ? maskStyle : undefined}
        className={containerClass}
      >
        {children}
      </div>
      {isSliderEnabled && scrollState.canScroll && (
        <div
          aria-hidden="true"
          className="border-ink mt-2 h-2 w-full overflow-hidden border bg-zinc-100 lg:hidden dark:bg-zinc-800"
        >
          <div
            className="bg-accent h-full"
            style={{
              width: `${scrollState.thumbPct}%`,
              marginLeft: `${scrollState.progress * (100 - scrollState.thumbPct)}%`,
            }}
          />
        </div>
      )}
    </div>
  );
}
