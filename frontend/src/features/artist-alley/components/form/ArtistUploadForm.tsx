'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { BookmarkPlus, Check, Edit3, Image as ImageIcon, Palette, X } from 'lucide-react';
import {
  Alert,
  BackLink,
  Button,
  CharCounter,
  CONBLOCK,
  FormActions,
  ImageUpload,
  MultiImageUploadSection,
  SocialLinksField,
  TextArea,
  TextInput,
} from '@/shared/components/ui';
import { api } from '@/shared/lib/api';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import { formatSlugToTitle } from '@/features/conventions';
import { useConvention } from '@/features/conventions/data/api';
import {
  artistKeys,
  useArtistAlleySettings,
  useArtistTemplates,
  useCreateArtist,
  useCreateArtistTemplate,
  useUpdateArtist,
  useUpdateArtistTemplate,
} from '../../api';
import { useQueryClient } from '@tanstack/react-query';
import {
  ARTIST_TAGS,
  type ArtistEntryDetail,
  type ArtistInfographic,
  type ArtistPhoto,
  type ArtistTemplate,
  type ArtistTemplateInfographic,
  type ArtistTemplatePhoto,
  type SocialLinks,
} from '../../types';

export interface ArtistUploadFormProps {
  conventionSlug?: string;
  initialData?: ArtistEntryDetail;
  mode?: 'entry' | 'template';
  initialTemplate?: ArtistTemplate;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const CAPTION_MAX_LENGTH = 100;

interface NewPhotoItem {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
}

export function ArtistUploadForm({
  conventionSlug = '',
  initialData,
  mode = 'entry',
  initialTemplate,
  onSuccess,
  onCancel,
}: ArtistUploadFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const isTemplateMode = mode === 'template';
  const { data: convention } = useConvention(isTemplateMode ? '' : conventionSlug);
  const { data: settings } = useArtistAlleySettings();
  const isEditMode = isTemplateMode ? Boolean(initialTemplate) : Boolean(initialData);
  const { data: savedTemplates = [] } = useArtistTemplates(!isTemplateMode);

  const isUnmounted =
    !isTemplateMode &&
    !isEditMode &&
    (Boolean(convention?.unmount_artist_alley) || Boolean(settings?.unmount_all_artist_alley));

  const createMutation = useCreateArtist(conventionSlug);
  const updateMutation = useUpdateArtist(initialData?.id ?? 0);
  const createTemplateMutation = useCreateArtistTemplate();
  const updateTemplateMutation = useUpdateArtistTemplate(initialTemplate?.id ?? 0);

  const seed = isTemplateMode ? initialTemplate : initialData;

  // Form State
  const [templateName, setTemplateName] = useState(initialTemplate?.template_name || '');
  const [loadedTemplateId, setLoadedTemplateId] = useState<number | null>(null);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState('');

  const [name, setName] = useState(seed?.name || '');
  const [tableNumber, setTableNumber] = useState(initialData?.table_number || '');
  const [location, setLocation] = useState(initialData?.location || '');
  const [description, setDescription] = useState(seed?.description || '');
  const [tags, setTags] = useState<string[]>(seed?.tags || []);
  const [socialLinks, setSocialLinks] = useState<SocialLinks>(seed?.social_links || {});
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(seed?.cover_image || null);
  const [coverLayout, setCoverLayout] = useState<'banner' | 'poster'>(
    seed?.cover_layout || 'banner'
  );
  const [clearCoverImage, setClearCoverImage] = useState(false);
  const [existingInfographics, setExistingInfographics] = useState<
    Array<ArtistInfographic | ArtistTemplateInfographic>
  >(seed?.infographics || []);
  const [clearLegacyInfographic, setClearLegacyInfographic] = useState(false);
  const [deleteInfographicIds, setDeleteInfographicIds] = useState<Set<number>>(new Set());
  const [newInfographics, setNewInfographics] = useState<NewPhotoItem[]>([]);
  const [existingPhotos, setExistingPhotos] = useState<Array<ArtistPhoto | ArtistTemplatePhoto>>(
    seed?.photos || []
  );
  const [existingCaptions, setExistingCaptions] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const p of seed?.photos || []) {
      map[p.id] = p.caption || '';
    }
    return map;
  });
  const [deletePhotoIds, setDeletePhotoIds] = useState<Set<number>>(new Set());
  const [newPhotos, setNewPhotos] = useState<NewPhotoItem[]>([]);

  // Validation & Error State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const newPhotosRef = useRef(newPhotos);
  newPhotosRef.current = newPhotos;
  const newInfographicsRef = useRef(newInfographics);
  newInfographicsRef.current = newInfographics;

  useEffect(() => {
    return () => {
      newPhotosRef.current.forEach((p) => {
        if (p.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(p.previewUrl);
        }
      });
      newInfographicsRef.current.forEach((p) => {
        if (p.previewUrl.startsWith('blob:')) {
          URL.revokeObjectURL(p.previewUrl);
        }
      });
    };
  }, []);

  const alleyHref = `/conventions/${conventionSlug}/artist-alley`;
  const displayName = convention?.name || formatSlugToTitle(conventionSlug);
  const activeExistingCount = existingPhotos.filter((p) => !deletePhotoIds.has(p.id)).length;
  const totalPhotosCount = activeExistingCount + newPhotos.length;
  const hasLegacyInfographic = Boolean(initialData?.infographic_image && !clearLegacyInfographic);
  const activeExistingInfographicsCount =
    existingInfographics.filter((p) => !deleteInfographicIds.has(p.id)).length +
    (hasLegacyInfographic ? 1 : 0);
  const totalInfographicsCount = activeExistingInfographicsCount + newInfographics.length;

  const toggleTag = (tag: string) => {
    setTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    if (errors.photos) {
      setErrors((prev) => ({ ...prev, photos: '' }));
    }

    const isImageFile = (file: File) =>
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name);
    const validFiles = Array.from(fileList).filter(isImageFile);
    const potentialTotal = totalPhotosCount + validFiles.length;

    if (potentialTotal > 30) {
      setErrors((prev) => ({
        ...prev,
        photos: 'You can upload a maximum of 30 photos per entry.',
      }));
    }

    const availableSlots = Math.max(0, 30 - totalPhotosCount);
    const filesToAdd = validFiles.slice(0, availableSlots);

    const newItems: NewPhotoItem[] = filesToAdd.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
    }));

    setNewPhotos((prev) => [...prev, ...newItems]);
  };

  const removeNewPhoto = (id: string) => {
    setNewPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const target = prev[idx];
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const markDeleteExistingPhoto = (photoId: number) => {
    setDeletePhotoIds((prev) => {
      const next = new Set(prev);
      next.add(photoId);
      return next;
    });
  };

  const undoDeleteExistingPhoto = (photoId: number) => {
    setDeletePhotoIds((prev) => {
      const next = new Set(prev);
      next.delete(photoId);
      return next;
    });
  };

  const handleInfographicsAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    if (errors.infographics) {
      setErrors((prev) => ({ ...prev, infographics: '' }));
    }

    const isImageFile = (file: File) =>
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|gif)$/i.test(file.name);
    const validFiles = Array.from(fileList).filter(isImageFile);
    const potentialTotal = totalInfographicsCount + validFiles.length;

    if (potentialTotal > 10) {
      setErrors((prev) => ({
        ...prev,
        infographics: 'You can upload a maximum of 10 infographics per entry.',
      }));
    }

    const availableSlots = Math.max(0, 10 - totalInfographicsCount);
    const filesToAdd = validFiles.slice(0, availableSlots);

    const newItems: NewPhotoItem[] = filesToAdd.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random()}`,
      file,
      previewUrl: URL.createObjectURL(file),
      caption: '',
    }));

    setNewInfographics((prev) => [...prev, ...newItems]);
  };

  const removeNewInfographic = (id: string) => {
    setNewInfographics((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
  };

  const markDeleteExistingInfographic = (infographicId: number) => {
    setDeleteInfographicIds((prev) => {
      const next = new Set(prev);
      next.add(infographicId);
      return next;
    });
  };

  const undoDeleteExistingInfographic = (infographicId: number) => {
    setDeleteInfographicIds((prev) => {
      const next = new Set(prev);
      next.delete(infographicId);
      return next;
    });
  };

  const handleApplyTemplate = (tpl: ArtistTemplate) => {
    setLoadedTemplateId(tpl.id);
    setName(tpl.name);
    setDescription(tpl.description || '');
    setTags(tpl.tags || []);
    setSocialLinks(tpl.social_links || {});
    setCoverLayout(tpl.cover_layout || 'banner');
    setCoverFile(null);
    setCoverPreview(tpl.cover_image || null);
    setClearCoverImage(false);
    setExistingInfographics(tpl.infographics || []);
    setDeleteInfographicIds(new Set());
    setExistingPhotos(tpl.photos || []);
    const caps: Record<number, string> = {};
    for (const p of tpl.photos || []) {
      caps[p.id] = p.caption || '';
    }
    setExistingCaptions(caps);
    setDeletePhotoIds(new Set());
    setErrors({});
  };

  const handleClearTemplate = () => {
    setLoadedTemplateId(null);
    setName('');
    setDescription('');
    setTags([]);
    setSocialLinks({});
    setCoverLayout('banner');
    setCoverFile(null);
    setCoverPreview(null);
    setClearCoverImage(false);
    setExistingInfographics([]);
    setDeleteInfographicIds(new Set());
    setExistingPhotos([]);
    setExistingCaptions({});
    setDeletePhotoIds(new Set());
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<string, string> = {};
    if (isTemplateMode && !templateName.trim()) {
      nextErrors.template_name = 'Template name is required.';
    }
    if (!name.trim()) {
      nextErrors.name = 'Artist or circle name is required.';
    }
    if (!isTemplateMode && saveAsTemplate && !saveTemplateName.trim()) {
      nextErrors.save_template_name = 'Please enter a name for the template.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const formData = new FormData();
    if (isTemplateMode) {
      formData.append('template_name', templateName.trim());
    } else {
      formData.append('table_number', tableNumber.trim());
      formData.append('location', location.trim());
    }
    formData.append('name', name.trim());
    formData.append('description', description.trim());
    formData.append('tags', JSON.stringify(tags));
    formData.append('social_links', JSON.stringify(socialLinks));

    formData.append('cover_layout', coverLayout);
    if (coverFile) {
      formData.append('cover_image', coverFile);
    } else if (isEditMode && clearCoverImage) {
      formData.append('clear_cover_image', 'true');
    }

    if (isEditMode && !isTemplateMode && clearLegacyInfographic) {
      formData.append('clear_infographic_image', 'true');
    }
    if (isEditMode && deleteInfographicIds.size > 0) {
      formData.append('delete_infographic_ids', Array.from(deleteInfographicIds).join(','));
    }
    if (newInfographics.length > 0) {
      newInfographics.forEach((p) => {
        formData.append('infographics', p.file);
      });
    }

    const trimmedCaptions: Record<string, string> = {};
    for (const p of existingPhotos) {
      if (!deletePhotoIds.has(p.id)) {
        trimmedCaptions[String(p.id)] = (existingCaptions[p.id] ?? '').trim();
      }
    }

    if (isEditMode) {
      if (deletePhotoIds.size > 0) {
        formData.append('delete_photo_ids', Array.from(deletePhotoIds).join(','));
      }
      formData.append('existing_captions', JSON.stringify(trimmedCaptions));
    } else if (!isTemplateMode && loadedTemplateId) {
      formData.append('template_id', String(loadedTemplateId));
      formData.append(
        'template_keep_cover',
        String(!clearCoverImage && !coverFile && Boolean(coverPreview))
      );
      const keptInfoIds = existingInfographics
        .filter((i) => !deleteInfographicIds.has(i.id))
        .map((i) => i.id);
      formData.append('template_infographic_ids', keptInfoIds.join(','));
      const keptPhotoIds = existingPhotos.filter((p) => !deletePhotoIds.has(p.id)).map((p) => p.id);
      formData.append('template_photo_ids', keptPhotoIds.join(','));
      formData.append('template_photo_captions', JSON.stringify(trimmedCaptions));
    }

    if (newPhotos.length > 0) {
      formData.append('captions', JSON.stringify(newPhotos.map((p) => p.caption.trim())));
      newPhotos.forEach((p) => {
        formData.append('photos', p.file);
      });
    }

    try {
      if (isTemplateMode) {
        if (isEditMode && initialTemplate) {
          await updateTemplateMutation.mutateAsync(formData);
        } else {
          await createTemplateMutation.mutateAsync(formData);
        }
        onSuccess?.();
        return;
      }

      let savedEntry: ArtistEntryDetail | { id: number; slug?: string };
      if (isEditMode && initialData) {
        savedEntry = await updateMutation.mutateAsync(formData);
      } else {
        savedEntry = await createMutation.mutateAsync(formData);
      }

      if (saveAsTemplate && savedEntry.id) {
        await api.post(`api/v1/artist-alley/${savedEntry.id}/save-template/`, {
          json: { template_name: saveTemplateName.trim() || name.trim() },
        });
        queryClient.invalidateQueries({ queryKey: artistKeys.templates() });
      }

      if (onSuccess) {
        onSuccess();
      } else {
        const targetSlug =
          savedEntry.slug || (isEditMode ? initialData?.slug || initialData?.id : savedEntry.id);
        router.push(`${alleyHref}/${targetSlug}`);
      }
    } catch (err) {
      const parsed = await parseApiFieldErrors(
        err,
        isTemplateMode ? 'Failed to save template.' : 'Failed to save artist booth.'
      );
      setErrors(parsed);
      setServerError(
        parsed.non_field_errors ||
          (isTemplateMode ? 'Failed to save template.' : 'Failed to save artist booth.')
      );
    }
  }

  if (isUnmounted) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="border-ink border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] dark:bg-zinc-900">
          <BackLink href={alleyHref}>Back to Artist Alley</BackLink>
          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-300">
            Artist Alley submissions are currently disabled for this convention.
          </p>
        </div>
      </div>
    );
  }

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    createTemplateMutation.isPending ||
    updateTemplateMutation.isPending;
  const showExistingMedia = isEditMode || Boolean(loadedTemplateId);

  return (
    <div
      className={cn(
        'space-y-6',
        !isEditMode && !isTemplateMode && 'mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8'
      )}
    >
      {!isTemplateMode && (
        <BackLink
          href={
            isEditMode && initialData
              ? `${alleyHref}/${initialData.slug || initialData.id}`
              : alleyHref
          }
          onClick={
            onCancel
              ? (e) => {
                  e.preventDefault();
                  onCancel();
                }
              : undefined
          }
        >
          {isEditMode
            ? `Back to ${initialData?.name || 'Artist Booth'}`
            : `Back to ${displayName} Artist Alley`}
        </BackLink>
      )}

      <form
        onSubmit={handleSubmit}
        className="border-ink space-y-6 border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900"
      >
        {/* Header */}
        <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <span className="font-display text-accent-pop block text-xs tracking-wider uppercase">
            {isTemplateMode ? 'Artist Alley Templates' : displayName}
          </span>
          <div className="mt-1 flex items-center gap-2.5">
            {isEditMode ? (
              <Edit3 className="text-accent dark:text-accent-soft h-5 w-5" />
            ) : (
              <Palette className="text-accent dark:text-accent-soft h-6 w-6" />
            )}
            <h1 className="font-display text-xl tracking-wider uppercase sm:text-2xl">
              {isTemplateMode
                ? isEditMode
                  ? 'Edit Template'
                  : 'Create Template'
                : isEditMode
                  ? 'Edit Artist Booth'
                  : 'Add Artist Booth'}
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-300">
            {isTemplateMode ? (
              'Save your studio info, tags, social links, and merch images to reuse at future conventions.'
            ) : (
              <>
                Share your booth number, merch catalogue, and social links for{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {displayName}
                </span>
                .
              </>
            )}
          </p>
        </div>

        {/* Load from Saved Template (Create Entry Mode) */}
        {!isTemplateMode && !isEditMode && savedTemplates.length > 0 && (
          <div className="border-ink space-y-3 border-2 bg-zinc-50 p-4 shadow-[3px_3px_0_var(--ink)] dark:bg-zinc-800/50">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <BookmarkPlus className="text-accent dark:text-accent-soft h-4 w-4" />
                  <span className="font-display text-xs font-bold tracking-wider uppercase">
                    Load from Template
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-300">
                  Click a saved template to prefill your studio details, socials, and merch images.
                </p>
              </div>
              {loadedTemplateId && (
                <Button type="button" variant="secondary" size="sm" onClick={handleClearTemplate}>
                  <X className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {savedTemplates.map((tpl) => {
                const isSelected = loadedTemplateId === tpl.id;
                const thumb = tpl.cover_image_thumb || tpl.cover_image;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className={cn(
                      CONBLOCK,
                      'flex items-center gap-3 p-2.5 text-left transition-all',
                      isSelected
                        ? 'bg-accent/15 ring-accent ring-2'
                        : 'bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800'
                    )}
                  >
                    <div className="border-ink relative h-11 w-11 shrink-0 overflow-hidden border-2 bg-zinc-50 dark:bg-zinc-800">
                      {thumb ? (
                        <Image
                          src={thumb}
                          alt={tpl.template_name}
                          fill
                          sizes="44px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-400">
                          <Palette className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="font-display truncate text-xs font-bold tracking-wide uppercase">
                          {tpl.template_name}
                        </p>
                        {isSelected && (
                          <span className="bg-accent text-ink inline-flex shrink-0 items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                            <Check className="h-3 w-3 stroke-3" />
                            Applied
                          </span>
                        )}
                      </div>
                      {tpl.name.trim().toLowerCase() !== tpl.template_name.trim().toLowerCase() && (
                        <p className="truncate text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                          {tpl.name}
                        </p>
                      )}
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="h-3 w-3" />
                          {tpl.photos_count} photos
                        </span>
                        {tpl.infographics_count > 0 && (
                          <span>· {tpl.infographics_count} infographics</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {serverError && <Alert variant="error">{serverError}</Alert>}

        {/* Template Name (Template Mode) */}
        {isTemplateMode && (
          <div>
            <label
              htmlFor="template-name"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Template Name <span className="text-red-500">*</span>
            </label>
            <TextInput
              id="template-name"
              value={templateName}
              onChange={(e) => {
                setTemplateName(e.target.value);
                if (errors.template_name) setErrors((prev) => ({ ...prev, template_name: '' }));
              }}
              placeholder="e.g., Main Merch Setup"
              maxLength={80}
              error={errors.template_name}
              wrapperClassName="mt-1.5"
            />
          </div>
        )}

        {/* Artist Name + Table + Hall */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="artist-name"
                className="font-display block text-xs tracking-wider uppercase"
              >
                Artist / Circle Name <span className="text-red-500">*</span>
              </label>
              <CharCounter current={name.length} max={30} />
            </div>
            <TextInput
              id="artist-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="e.g., Miku Studio"
              maxLength={30}
              error={errors.name}
              wrapperClassName="mt-1.5"
            />
          </div>

          {!isTemplateMode && (
            <>
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="artist-table"
                    className="font-display block text-xs tracking-wider uppercase"
                  >
                    Booth Number
                  </label>
                  <CharCounter current={tableNumber.length} max={15} />
                </div>
                <TextInput
                  id="artist-table"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  placeholder="e.g., A-12"
                  maxLength={15}
                  wrapperClassName="mt-1.5"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="artist-location"
                    className="font-display block text-xs tracking-wider uppercase"
                  >
                    Hall / Row Location
                  </label>
                  <CharCounter current={location.length} max={15} />
                </div>
                <TextInput
                  id="artist-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Hall B, Row 4"
                  maxLength={15}
                  wrapperClassName="mt-1.5"
                />
              </div>
            </>
          )}
        </div>

        {/* Tags */}
        <div>
          <span className="font-display block text-xs tracking-wider uppercase">
            Categories / Merch Tags
          </span>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Select all that apply to your booth.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {ARTIST_TAGS.map((tag) => {
              const selected = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={cn(
                    CONBLOCK,
                    'cursor-pointer px-3 py-1 text-xs font-bold uppercase transition-colors',
                    selected
                      ? 'bg-accent text-white'
                      : 'bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                  )}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Description */}
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="artist-description"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Description / Merch Menu Notes
            </label>
            <CharCounter current={description.length} max={1000} />
          </div>
          <TextArea
            id="artist-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell attendees what you're selling, commission info, or booth specials..."
            rows={4}
            maxLength={1000}
            className="mt-1.5"
          />
        </div>

        {/* Social Links */}
        <SocialLinksField
          value={socialLinks}
          onChange={setSocialLinks}
          title="Artist Socials & Shop (Optional)"
          subtitle="Link your socials or online store so fans can follow you!"
          handlePlaceholder="@artist"
          websitePlaceholder="https://yourshop.com"
        />

        {/* Cover Photo */}
        <div>
          <ImageUpload
            id="artist-cover-image"
            label="Cover Photo (Optional)"
            description="Displayed on your Artist Alley card and booth page (PNG, JPG, or WEBP)"
            previewUrl={clearCoverImage ? null : coverPreview}
            aspectRatioClass={
              coverLayout === 'poster' ? 'aspect-[3/4] max-w-xs' : 'aspect-[16/10] max-w-md'
            }
            canUndoRemove={Boolean(
              showExistingMedia &&
              (seed?.cover_image ||
                savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image) &&
              clearCoverImage
            )}
            onUndoRemove={() => {
              setClearCoverImage(false);
              const origCover =
                seed?.cover_image ||
                savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image ||
                null;
              setCoverPreview(origCover);
              setCoverLayout(seed?.cover_layout || 'banner');
            }}
            onFileSelect={(file) => {
              if (coverPreview && coverPreview.startsWith('blob:')) {
                URL.revokeObjectURL(coverPreview);
              }
              setCoverFile(file);
              setCoverPreview(URL.createObjectURL(file));
              setClearCoverImage(false);
            }}
            onRemove={() => {
              if (coverPreview && coverPreview.startsWith('blob:')) {
                URL.revokeObjectURL(coverPreview);
              }
              setCoverFile(null);
              if (
                showExistingMedia &&
                (seed?.cover_image ||
                  savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image)
              ) {
                setClearCoverImage(true);
              } else {
                setCoverPreview(null);
              }
            }}
          />

          {(coverPreview || (seed?.cover_image && !clearCoverImage)) && !clearCoverImage && (
            <div className="border-ink mt-3 border-2 bg-zinc-50 p-3 shadow-[2px_2px_0_var(--ink)] sm:p-4 dark:bg-zinc-900">
              <span className="font-display block text-xs tracking-wider uppercase">
                Display Format
              </span>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-300">
                Choose how this cover photo is displayed on your booth page.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setCoverLayout('poster')}
                  className={cn(
                    CONBLOCK,
                    'flex flex-col items-start p-3 text-left',
                    coverLayout === 'poster'
                      ? 'bg-accent/15 ring-accent font-bold ring-2'
                      : 'bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700/60'
                  )}
                >
                  <span className="font-display block text-xs tracking-wide uppercase">
                    Portrait Flyer (Vertical)
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug font-normal text-zinc-500 dark:text-zinc-300">
                    Featured vertical poster beside your booth details. Best for flyers and vertical
                    art.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCoverLayout('banner')}
                  className={cn(
                    CONBLOCK,
                    'flex flex-col items-start p-3 text-left',
                    coverLayout === 'banner'
                      ? 'bg-accent/15 ring-accent font-bold ring-2'
                      : 'bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700/60'
                  )}
                >
                  <span className="font-display block text-xs tracking-wide uppercase">
                    Landscape Banner (Horizontal)
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug font-normal text-zinc-500 dark:text-zinc-300">
                    Wide banner across the top of your booth page. Best for landscape banners.
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Merch Infographics / Menus */}
        <MultiImageUploadSection
          label="Merch Infographics / Menus (Optional)"
          description="Upload full price sheets or table menu graphics (up to 10 images)."
          maxImages={10}
          dropzoneLabel="Drop merch infographics here or click to browse"
          error={errors.infographics}
          aspectRatioClass="aspect-[3/4]"
          isEditMode={showExistingMedia}
          existingImages={[
            ...(initialData?.infographic_image
              ? [
                  {
                    id: -1,
                    image: initialData.infographic_image,
                    image_thumb: initialData.infographic_image_thumb,
                  },
                ]
              : []),
            ...existingInfographics,
          ]}
          existingImagesLabel={loadedTemplateId ? 'Template Infographics' : 'Existing Infographics'}
          deletedIds={new Set([...deleteInfographicIds, ...(clearLegacyInfographic ? [-1] : [])])}
          onMarkDeleteExisting={(id) => {
            if (id === -1) setClearLegacyInfographic(true);
            else markDeleteExistingInfographic(id);
          }}
          onUndoDeleteExisting={(id) => {
            if (id === -1) setClearLegacyInfographic(false);
            else undoDeleteExistingInfographic(id);
          }}
          newImages={newInfographics}
          newImagesLabel={showExistingMedia ? 'New Infographics to Add' : 'Selected Infographics'}
          onFilesAdded={handleInfographicsAdded}
          onRemoveNew={removeNewInfographic}
        />

        {/* Merch / Portfolio Photos */}
        <MultiImageUploadSection
          label="Merch & Portfolio Previews"
          description="Upload your merch menu, prints, charms, or table display (up to 30 images)."
          maxImages={30}
          dropzoneLabel="Drop merch & art previews here or click to browse"
          error={errors.photos}
          aspectRatioClass="aspect-square"
          isEditMode={showExistingMedia}
          existingImages={existingPhotos}
          existingImagesLabel={loadedTemplateId ? 'Template Images' : 'Existing Images'}
          deletedIds={deletePhotoIds}
          onMarkDeleteExisting={markDeleteExistingPhoto}
          onUndoDeleteExisting={undoDeleteExistingPhoto}
          newImages={newPhotos}
          newImagesLabel={showExistingMedia ? 'New Images to Add' : 'Selected Images'}
          onFilesAdded={handleFilesAdded}
          onRemoveNew={removeNewPhoto}
          enableCaptions
          maxCaptionLength={CAPTION_MAX_LENGTH}
          existingCaptions={existingCaptions}
          onExistingCaptionChange={(id, val) =>
            setExistingCaptions((prev) => ({ ...prev, [id]: val }))
          }
          onNewCaptionChange={(id, val) =>
            setNewPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, caption: val } : p)))
          }
        />

        {/* Save as Template option */}
        {!isTemplateMode && !isEditMode && savedTemplates.length < 5 && (
          <div className="border-ink/30 space-y-2.5 border-2 border-dashed bg-zinc-50 p-3.5 dark:border-zinc-700 dark:bg-zinc-800/40">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={saveAsTemplate}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSaveAsTemplate(checked);
                  if (checked && !saveTemplateName.trim() && name.trim()) {
                    setSaveTemplateName(name.trim());
                  }
                }}
                className="accent-accent h-4 w-4 cursor-pointer"
              />
              <span className="font-display text-xs tracking-wider uppercase">
                Also save as a reusable template ({savedTemplates.length}/5 used)
              </span>
            </label>
            {saveAsTemplate && (
              <div>
                <TextInput
                  value={saveTemplateName}
                  onChange={(e) => {
                    setSaveTemplateName(e.target.value);
                    if (errors.save_template_name) {
                      setErrors((prev) => ({ ...prev, save_template_name: '' }));
                    }
                  }}
                  placeholder="Template name (e.g., Main Merch Setup)"
                  maxLength={80}
                  error={errors.save_template_name}
                />
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <FormActions
          isSubmitting={isPending}
          submitLabel={
            isTemplateMode ? (
              isEditMode ? (
                <>
                  <span className="hidden sm:inline">Save Template</span>
                  <span className="sm:hidden">Save</span>
                </>
              ) : (
                <>
                  <span className="hidden sm:inline">Create Template</span>
                  <span className="sm:hidden">Create</span>
                </>
              )
            ) : isEditMode ? (
              <>
                <span className="hidden sm:inline">Save Changes</span>
                <span className="sm:hidden">Save</span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Add Booth</span>
                <span className="sm:hidden">Add</span>
              </>
            )
          }
          onCancel={onCancel || (() => router.push(alleyHref))}
        />
      </form>
    </div>
  );
}
