'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { Image as ImageIcon, Palette } from 'lucide-react';
import { CONBLOCK } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';
import type { ArtistTemplate } from '../../types';

export interface TemplateSummaryCardProps {
  template: ArtistTemplate;
  onClick?: () => void;
  isSelected?: boolean;
  badge?: ReactNode;
  footer?: ReactNode;
  compact?: boolean;
}

export function TemplateSummaryCard({
  template,
  onClick,
  isSelected = false,
  badge,
  footer,
  compact = false,
}: TemplateSummaryCardProps) {
  const thumb = template.cover_image_thumb || template.cover_image;
  const showArtistSubtitle =
    template.name.trim().toLowerCase() !== template.template_name.trim().toLowerCase();

  const body = (
    <>
      <div className="flex min-w-0 items-start gap-3">
        <div
          className={cn(
            'border-ink relative shrink-0 overflow-hidden border-2 bg-zinc-50 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800',
            compact ? 'h-11 w-11' : 'h-12 w-12'
          )}
        >
          {thumb ? (
            <Image
              src={thumb}
              alt={template.template_name}
              fill
              sizes={compact ? '44px' : '48px'}
              className="object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-400">
              <Palette className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center justify-between gap-1.5">
            <p
              title={template.template_name}
              className={cn(
                'font-display min-w-0 truncate font-bold tracking-wide uppercase',
                compact ? 'text-xs' : 'text-sm'
              )}
            >
              {template.template_name}
            </p>
            {badge}
          </div>

          {showArtistSubtitle && (
            <p
              title={template.name}
              className="mt-0.5 truncate text-[11px] font-semibold text-zinc-500 dark:text-zinc-400"
            >
              {template.name}
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <ImageIcon className="h-3 w-3" />
              {template.photos_count} photos
            </span>
            {template.infographics_count > 0 && (
              <span>· {template.infographics_count} infographics</span>
            )}
          </div>
        </div>
      </div>

      {footer && (
        <div className="border-ink/20 mt-4 flex items-center justify-end border-t-2 border-dashed pt-3">
          {footer}
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          CONBLOCK,
          'flex w-full min-w-0 flex-col justify-between overflow-hidden p-2.5 text-left transition-all',
          isSelected
            ? 'bg-accent/15 ring-accent ring-2'
            : 'bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800'
        )}
      >
        {body}
      </button>
    );
  }

  return (
    <div className="border-ink flex w-full min-w-0 flex-col justify-between overflow-hidden border-2 bg-white p-4 shadow-[3px_3px_0_var(--ink)] transition-colors dark:bg-zinc-900">
      {body}
    </div>
  );
}
