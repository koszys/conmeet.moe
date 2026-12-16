'use client';

import { useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import { Alert, Button, FormActions, FormField, Modal, TextInput } from '@/shared/components/ui';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { useSaveEntryAsTemplate } from '../../api';

export interface SaveTemplateModalProps {
  artist: { id: number; name: string };
  isOpen: boolean;
  onClose: () => void;
}

export function SaveTemplateModal({ artist, isOpen, onClose }: SaveTemplateModalProps) {
  if (!isOpen) return null;
  return (
    <SaveTemplateModalContent
      key={`${artist.id}-${artist.name}`}
      artist={artist}
      onClose={onClose}
    />
  );
}

function SaveTemplateModalContent({
  artist,
  onClose,
}: {
  artist: { id: number; name: string };
  onClose: () => void;
}) {
  const saveMutation = useSaveEntryAsTemplate(artist.id);
  const [templateName, setTemplateName] = useState(artist.name.slice(0, 40));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = templateName.trim();
    if (!trimmed) {
      setError('Please enter a template name.');
      return;
    }
    if (trimmed.length > 40) {
      setError('Template name must be 40 characters or fewer.');
      return;
    }
    try {
      await saveMutation.mutateAsync(trimmed);
      setSaved(true);
    } catch (err) {
      const parsed = await parseApiFieldErrors(err, 'Failed to save template.');
      setError(parsed.template_name || parsed.non_field_errors || 'Failed to save template.');
    }
  }

  return (
    <Modal isOpen onClose={onClose} maxWidth="md" ariaLabel="Save as Template">
      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <BookmarkPlus className="text-accent dark:text-accent-soft h-5 w-5" />
          <h2 className="font-display text-lg font-bold tracking-wider uppercase">
            Save as Template
          </h2>
        </div>
        {saved ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              <span>Template &ldquo;{templateName.trim()}&rdquo; saved!</span>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              You can now load this template when submitting to future conventions, or manage it in
              Account Settings.
            </p>
            <div className="flex justify-end">
              <Button type="button" variant="primary" size="sm" onClick={onClose}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-zinc-600 dark:text-zinc-300">
              Saves this booth&apos;s name, bio, tags, social links, cover image, infographics, and
              merch photos as a reusable template (up to 5 templates).
            </p>

            {error && <Alert variant="error">{error}</Alert>}

            <FormField
              label="Template Name"
              htmlFor="save-template-name"
              required
              count={templateName.length}
              maxCount={40}
            >
              <TextInput
                id="save-template-name"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g., Main Merch Setup"
                maxLength={40}
              />
            </FormField>

            <FormActions
              isSubmitting={saveMutation.isPending}
              submitIcon={<BookmarkPlus className="h-4 w-4" />}
              submitLabel={
                <>
                  <span className="hidden sm:inline">Save Template</span>
                  <span className="sm:hidden">Save</span>
                </>
              }
              onCancel={onClose}
              className="flex-nowrap"
            />
          </form>
        )}
      </div>
    </Modal>
  );
}
