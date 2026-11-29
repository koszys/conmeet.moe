'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Image as ImageIcon, Palette } from 'lucide-react';
import { Badge, ConfirmDeleteModal, DeleteButton, EmptyState } from '@/shared/components/ui';
import { useArtistTemplates, useDeleteArtistTemplate } from '../../api';
import type { ArtistTemplate } from '../../types';

const MAX_TEMPLATES = 5;

export function ArtistTemplatesSection() {
  const { data: templates = [], isLoading } = useArtistTemplates(true);
  const deleteMutation = useDeleteArtistTemplate();

  const [deletingTemplate, setDeletingTemplate] = useState<ArtistTemplate | null>(null);

  return (
    <section
      aria-label="Artist Alley Templates"
      className="border-ink mt-8 rounded-none border-2 border-dashed bg-white/70 p-6 backdrop-blur-sm md:p-8 dark:bg-[#373b3e]/70"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-sm font-bold tracking-widest uppercase">
          Artist Alley Templates
        </h2>
        <Badge variant="outline" size="sm">
          {templates.length}/{MAX_TEMPLATES}
        </Badge>
      </div>

      {isLoading ? (
        <p className="mt-5 text-sm text-zinc-500 dark:text-zinc-400">Loading templates...</p>
      ) : templates.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            title="No Saved Templates"
            description="Save a template from any Artist Alley submission or booth page to reuse it at future conventions."
          />
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {templates.map((tpl) => {
            const thumb = tpl.cover_image_thumb || tpl.cover_image;
            return (
              <div
                key={tpl.id}
                className="border-ink flex flex-col justify-between border-2 bg-white p-4 shadow-[3px_3px_0_var(--ink)] transition-colors dark:bg-zinc-900"
              >
                <div className="flex items-start gap-3">
                  <div className="border-ink relative h-12 w-12 shrink-0 overflow-hidden border-2 bg-zinc-50 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={tpl.template_name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-400">
                        <Palette className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-sm font-bold tracking-wide uppercase">
                      {tpl.template_name}
                    </p>
                    {tpl.name.trim().toLowerCase() !== tpl.template_name.trim().toLowerCase() && (
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        {tpl.name}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="h-3 w-3" />
                        {tpl.photos_count} photos
                      </span>
                      {tpl.infographics_count > 0 && (
                        <span>· {tpl.infographics_count} infographics</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-ink/20 mt-4 flex items-center justify-end border-t-2 border-dashed pt-3">
                  <DeleteButton
                    variant="button"
                    colorStyle="danger-solid"
                    onClick={() => setDeletingTemplate(tpl)}
                    title={`Delete ${tpl.template_name}`}
                    ariaLabel={`Delete ${tpl.template_name}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-300">
        Saved templates can be loaded when submitting a booth to a new convention. Save new
        templates from any Artist Alley submission or booth page.
      </p>

      <ConfirmDeleteModal
        isOpen={Boolean(deletingTemplate)}
        onClose={() => setDeletingTemplate(null)}
        onConfirm={async () => {
          if (!deletingTemplate) return;
          await deleteMutation.mutateAsync(deletingTemplate.id);
          setDeletingTemplate(null);
        }}
        itemName={deletingTemplate?.template_name || ''}
        itemType="Artist Template"
        isPending={deleteMutation.isPending}
        warningMessage={`Delete template "${deletingTemplate?.template_name || ''}"? Existing convention booths created from this template will not be affected.`}
      />
    </section>
  );
}
