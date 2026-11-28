'use client';

import Image from 'next/image';
import { Camera, type LucideIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export interface PhotoCollagePreviewProps {
  photos: string[];
  alt: string;
  emptyIcon?: LucideIcon;
  emptyLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Renders a 0 / 1 / 2 / 3 / 4+ image collage preview inside an aspect-[16/10] frame.
 * Used by both Meetup Album cards and Artist Alley cards.
 */
export function PhotoCollagePreview({
  photos,
  alt,
  emptyIcon: EmptyIcon = Camera,
  emptyLabel = 'Photo Gallery',
  className,
  children,
}: PhotoCollagePreviewProps) {
  return (
    <div
      className={cn(
        'border-ink pointer-events-none relative aspect-[16/10] w-full overflow-hidden border-b-2 bg-zinc-100 dark:bg-zinc-800',
        className
      )}
    >
      {photos.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-zinc-400 dark:text-zinc-500">
          <EmptyIcon className="h-10 w-10 opacity-30" />
          <span className="font-display mt-2 text-[11px] tracking-wider uppercase opacity-60">
            {emptyLabel}
          </span>
        </div>
      ) : photos.length === 1 ? (
        <Image
          src={photos[0]}
          alt={alt}
          fill
          sizes="(max-width: 640px) 100vw, 33vw"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : photos.length === 2 ? (
        <div className="grid h-full w-full grid-cols-2 gap-0.5 bg-zinc-900">
          {photos.map((src, i) => (
            <div key={i} className="relative h-full w-full overflow-hidden bg-zinc-950">
              <Image
                src={src}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, 20vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      ) : photos.length === 3 ? (
        <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-zinc-900">
          <div className="relative row-span-2 h-full w-full overflow-hidden bg-zinc-950">
            <Image
              src={photos[0]}
              alt=""
              fill
              sizes="(max-width: 640px) 50vw, 20vw"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
          {photos.slice(1, 3).map((src, i) => (
            <div key={i} className="relative h-full w-full overflow-hidden bg-zinc-950">
              <Image
                src={src}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, 15vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-zinc-900">
          {photos.slice(0, 4).map((src, i) => (
            <div key={i} className="relative h-full w-full overflow-hidden bg-zinc-950">
              <Image
                src={src}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, 15vw"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      )}

      {children}
    </div>
  );
}
