'use client';

import { useState } from 'react';
import { Badge, ConfirmDeleteModal, DeleteButton, EmptyState } from '@/shared/components/ui';
import { useArtistTemplates, useDeleteArtistTemplate } from '../../api';
import type { ArtistTemplate } from '../../types';
import { TemplateSummaryCard } from './TemplateSummaryCard';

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
          {templates.map((tpl) => (
            <TemplateSummaryCard
              key={tpl.id}
              template={tpl}
              footer={
                <DeleteButton
                  variant="button"
                  colorStyle="danger-solid"
                  onClick={() => setDeletingTemplate(tpl)}
                  title={`Delete ${tpl.template_name}`}
                  ariaLabel={`Delete ${tpl.template_name}`}
                />
              }
            />
          ))}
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
