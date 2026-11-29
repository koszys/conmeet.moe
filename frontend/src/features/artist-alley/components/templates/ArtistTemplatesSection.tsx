'use client';

import { useState } from 'react';
import Image from 'next/image';
import { BookmarkPlus, Image as ImageIcon, Palette, Plus } from 'lucide-react';
import {
  Badge,
  Button,
  ConfirmDeleteModal,
  DeleteButton,
  EditButton,
  EmptyState,
} from '@/shared/components/ui';
import { useArtistTemplates, useDeleteArtistTemplate } from '../../api';
import type { ArtistTemplate } from '../../types';
import { ArtistUploadForm } from '../form/ArtistUploadForm';

const MAX_TEMPLATES = 5;

export function ArtistTemplatesSection() {
  const { data: templates = [], isLoading } = useArtistTemplates(true);
  const deleteMutation = useDeleteArtistTemplate();

  const [isCreating, setIsCreating] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ArtistTemplate | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState<ArtistTemplate | null>(null);

  if (isCreating || editingTemplate) {
    return (
      <section aria-label="Artist Alley Template Editor">
        <ArtistUploadForm
          mode="template"
          initialTemplate={editingTemplate ?? undefined}
          onSuccess={() => {
            setIsCreating(false);
            setEditingTemplate(null);
          }}
          onCancel={() => {
            setIsCreating(false);
            setEditingTemplate(null);
          }}
        />
      </section>
    );
  }

  return (
    <section
      aria-label="Artist Alley Templates"
      className="border-ink border-2 bg-white p-6 shadow-[4px_4px_0_var(--ink)] dark:bg-zinc-900"
    >
      <div className="border-ink/20 flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BookmarkPlus className="text-accent dark:text-accent-soft h-5 w-5" />
            <h2 className="font-display text-lg font-bold tracking-wider uppercase">
              Artist Alley Templates
            </h2>
            <Badge variant="outline" size="sm">
              {templates.length}/{MAX_TEMPLATES}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
            Save your studio details, tags, socials, and merch images to reuse at future
            conventions.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="sm"
          disabled={templates.length >= MAX_TEMPLATES}
          onClick={() => setIsCreating(true)}
          title={
            templates.length >= MAX_TEMPLATES
              ? `Maximum of ${MAX_TEMPLATES} templates reached`
              : 'Create a new Artist Alley template'
          }
        >
          <Plus className="h-4 w-4" />
          <span>New Template</span>
        </Button>
      </div>

      {isLoading ? (
        <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">Loading templates...</p>
      ) : templates.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No Saved Templates"
            description="Create a template here or click 'Save as Template' on any of your Artist Alley booths."
          />
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {templates.map((tpl) => {
            const thumb = tpl.cover_image_thumb || tpl.cover_image;
            return (
              <div
                key={tpl.id}
                className="border-ink flex flex-col justify-between gap-3 border-2 bg-zinc-50 p-3.5 shadow-[2px_2px_0_var(--ink)] dark:bg-zinc-800/60"
              >
                <div className="flex items-start gap-3">
                  <div className="border-ink relative h-14 w-14 shrink-0 overflow-hidden border-2 bg-white dark:bg-zinc-900">
                    {thumb ? (
                      <Image
                        src={thumb}
                        alt={tpl.template_name}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-400">
                        <Palette className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="font-display truncate text-sm font-bold tracking-wide uppercase">
                      {tpl.template_name}
                    </h3>
                    <p className="truncate text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {tpl.name}
                    </p>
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

                <div className="border-ink/20 flex items-center justify-end gap-2 border-t-2 border-dashed pt-2.5">
                  <EditButton
                    variant="button"
                    onClick={() => setEditingTemplate(tpl)}
                    title={`Edit ${tpl.template_name}`}
                    ariaLabel={`Edit ${tpl.template_name}`}
                  />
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
