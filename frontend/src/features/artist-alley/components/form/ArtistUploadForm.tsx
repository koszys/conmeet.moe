'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookmarkPlus, Check, Edit3, Palette, X } from 'lucide-react';
import {
  Alert,
  BackLink,
  Badge,
  Button,
  CONBLOCK,
  FormActions,
  FormField,
  ImageUpload,
  MultiImageUploadSection,
  SocialLinksField,
  TextArea,
  TextInput,
} from '@/shared/components/ui';
import { api } from '@/shared/lib/api';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import {
  deleteConventionMapPin,
  findMapPinForTarget,
  formatSlugToTitle,
  MapPinPicker,
  upsertConventionMapPin,
  useConvention,
  type MapPinDraft,
} from '@/features/conventions';
import {
  artistKeys,
  useArtistAlleySettings,
  useArtistTemplates,
  useConventionArtists,
  useCreateArtist,
  useUpdateArtist,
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
import { TemplateSummaryCard } from '../templates';

export interface ArtistUploadFormProps {
  conventionSlug: string;
  initialData?: ArtistEntryDetail;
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
  conventionSlug,
  initialData,
  onSuccess,
  onCancel,
}: ArtistUploadFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: convention } = useConvention(conventionSlug);
  const { data: settings } = useArtistAlleySettings();
  const isEditMode = Boolean(initialData);
  const { data: savedTemplates = [] } = useArtistTemplates(!isEditMode);

  const isUnmounted =
    !isEditMode &&
    (Boolean(convention?.unmount_artist_alley) || Boolean(settings?.unmount_all_artist_alley));

  const createMutation = useCreateArtist(conventionSlug);
  const updateMutation = useUpdateArtist(initialData?.id ?? 0);

  // Form State
  const [loadedTemplateId, setLoadedTemplateId] = useState<number | null>(null);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const existingPin = findMapPinForTarget(convention, 'artist', initialData?.id);
  const [mapPin, setMapPin] = useState<MapPinDraft | null>(() =>
    existingPin
      ? {
          map_id: existingPin.mapId,
          x_percent: existingPin.pin.x_percent,
          y_percent: existingPin.pin.y_percent,
        }
      : null
  );
  const { data: conventionArtistsData } = useConventionArtists(conventionSlug, { page_size: 100 });

  const [name, setName] = useState(initialData?.name || '');
  const [tableNumber, setTableNumber] = useState(initialData?.table_number || '');
  const [location, setLocation] = useState(initialData?.location || '');

  const normalizedTable = tableNumber.trim().toLowerCase();
  const normalizedArtistLoc = location.trim().toLowerCase();
  const matchedArtistPin =
    !isEditMode && !mapPin && convention?.maps && conventionArtistsData?.results
      ? (conventionArtistsData.results
          .filter((a) => {
            const tableMatch =
              normalizedTable.length >= 2 &&
              (a.table_number || '').trim().toLowerCase() === normalizedTable;
            const locMatch =
              normalizedArtistLoc.length >= 2 &&
              (a.location || '').trim().toLowerCase() === normalizedArtistLoc;
            return tableMatch || locMatch;
          })
          .map((a) => findMapPinForTarget(convention, 'artist', a.id))
          .find(Boolean) ?? null)
      : null;

  if (matchedArtistPin && !mapPin) {
    setMapPin({
      map_id: matchedArtistPin.mapId,
      x_percent: matchedArtistPin.pin.x_percent,
      y_percent: matchedArtistPin.pin.y_percent,
    });
  }
  const [description, setDescription] = useState(initialData?.description || '');
  const [tags, setTags] = useState<string[]>(initialData?.tags || []);
  const [socialLinks, setSocialLinks] = useState<SocialLinks>(initialData?.social_links || {});
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(initialData?.cover_image || null);
  const [coverLayout, setCoverLayout] = useState<'banner' | 'poster'>(
    initialData?.cover_layout || 'banner'
  );
  const [clearCoverImage, setClearCoverImage] = useState(false);
  const [existingInfographics, setExistingInfographics] = useState<
    Array<ArtistInfographic | ArtistTemplateInfographic>
  >(initialData?.infographics || []);
  const [clearLegacyInfographic, setClearLegacyInfographic] = useState(false);
  const [deleteInfographicIds, setDeleteInfographicIds] = useState<Set<number>>(new Set());
  const [newInfographics, setNewInfographics] = useState<NewPhotoItem[]>([]);
  const [existingPhotos, setExistingPhotos] = useState<Array<ArtistPhoto | ArtistTemplatePhoto>>(
    initialData?.photos || []
  );
  const [existingCaptions, setExistingCaptions] = useState<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    for (const p of initialData?.photos || []) {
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
    if (!name.trim()) {
      nextErrors.name = 'Artist or circle name is required.';
    }
    if (!isEditMode && saveAsTemplate && !saveTemplateName.trim()) {
      nextErrors.save_template_name = 'Please enter a name for the template.';
    } else if (!isEditMode && saveAsTemplate && saveTemplateName.trim().length > 40) {
      nextErrors.save_template_name = 'Template name must be 40 characters or fewer.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('table_number', tableNumber.trim());
    formData.append('location', location.trim());
    formData.append('description', description.trim());
    formData.append('tags', JSON.stringify(tags));
    formData.append('social_links', JSON.stringify(socialLinks));

    formData.append('cover_layout', coverLayout);
    if (coverFile) {
      formData.append('cover_image', coverFile);
    } else if (isEditMode && clearCoverImage) {
      formData.append('clear_cover_image', 'true');
    }

    if (isEditMode && clearLegacyInfographic) {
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
    } else if (loadedTemplateId) {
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
      let savedEntry: ArtistEntryDetail | { id: number; slug?: string };
      if (isEditMode && initialData) {
        savedEntry = await updateMutation.mutateAsync(formData);
      } else {
        savedEntry = await createMutation.mutateAsync(formData);
      }

      if (savedEntry.id) {
        if (mapPin) {
          await upsertConventionMapPin(conventionSlug, {
            ...mapPin,
            pin_type: 'artist',
            target_id: savedEntry.id,
            label: name.trim() || tableNumber.trim() || 'Artist Booth',
          }).catch(() => {});
        } else if (isEditMode && existingPin) {
          await deleteConventionMapPin(conventionSlug, 'artist', savedEntry.id).catch(() => {});
        }
      }

      if (!isEditMode && saveAsTemplate && savedEntry.id) {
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
      const parsed = await parseApiFieldErrors(err, 'Failed to save artist booth.');
      setErrors(parsed);
      setServerError(parsed.non_field_errors || 'Failed to save artist booth.');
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

  const isPending = createMutation.isPending || updateMutation.isPending;
  const showExistingMedia = isEditMode || Boolean(loadedTemplateId);

  return (
    <div className={cn('space-y-6', !isEditMode && 'mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8')}>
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

      <form
        onSubmit={handleSubmit}
        className="border-ink space-y-8 border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900"
      >
        {/* Header */}
        <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <span className="font-display text-accent-pop block text-xs tracking-wider uppercase">
            {displayName}
          </span>
          <div className="mt-1 flex items-center gap-2.5">
            {isEditMode ? (
              <Edit3 className="text-accent dark:text-accent-soft h-5 w-5" />
            ) : (
              <Palette className="text-accent dark:text-accent-soft h-6 w-6" />
            )}
            <h1 className="font-display text-xl tracking-wider uppercase sm:text-2xl">
              {isEditMode ? 'Edit Artist Booth' : 'Add Artist Booth'}
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-300">
            Share your booth number, merch catalogue, and social links for{' '}
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">{displayName}</span>.
          </p>
        </div>

        {/* Load from Saved Template (Create Entry Mode) */}
        {!isEditMode && savedTemplates.length > 0 && (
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
                return (
                  <TemplateSummaryCard
                    key={tpl.id}
                    template={tpl}
                    compact
                    isSelected={isSelected}
                    onClick={() => handleApplyTemplate(tpl)}
                    badge={
                      isSelected ? (
                        <span className="bg-accent text-ink inline-flex shrink-0 items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                          <Check className="h-3 w-3 stroke-3" />
                          Applied
                        </span>
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        )}

        {serverError && <Alert variant="error">{serverError}</Alert>}

        {/* Artist Name + Table + Hall */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Artist / Circle Name"
            htmlFor="artist-name"
            required
            count={name.length}
            maxCount={30}
            className="sm:col-span-2"
          >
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
            />
          </FormField>

          <FormField
            label="Booth Number"
            htmlFor="artist-table"
            count={tableNumber.length}
            maxCount={15}
          >
            <TextInput
              id="artist-table"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="e.g., A-12"
              maxLength={15}
            />
          </FormField>

          <FormField
            label="Hall / Row Location"
            htmlFor="artist-location"
            count={location.length}
            maxCount={15}
          >
            <TextInput
              id="artist-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Hall B, Row 4"
              maxLength={15}
            />
          </FormField>
        </div>

        <MapPinPicker
          conventionSlug={conventionSlug}
          pinType="artist"
          value={mapPin}
          onChange={setMapPin}
          matchQuery={tableNumber || location}
        />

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
        <FormField
          label="Description / Merch Menu Notes"
          htmlFor="artist-description"
          count={description.length}
          maxCount={1000}
        >
          <TextArea
            id="artist-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tell attendees what you're selling, commission info, or booth specials..."
            rows={4}
            maxLength={1000}
          />
        </FormField>

        {/* Social Links */}
        <div className="border-ink/25 border-t-2 border-dashed pt-6 dark:border-zinc-600">
          <SocialLinksField
            value={socialLinks}
            onChange={setSocialLinks}
            title="Artist Socials & Shop (Optional)"
            subtitle="Link your socials or online store so fans can follow you!"
            handlePlaceholder="@artist"
            websitePlaceholder="https://yourshop.com"
          />
        </div>

        {/* Cover Photo */}
        <div className="border-ink/25 border-t-2 border-dashed pt-6 dark:border-zinc-600">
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
              (initialData?.cover_image ||
                savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image) &&
              clearCoverImage
            )}
            onUndoRemove={() => {
              setClearCoverImage(false);
              const origCover =
                initialData?.cover_image ||
                savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image ||
                null;
              setCoverPreview(origCover);
              setCoverLayout(initialData?.cover_layout || 'banner');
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
                (initialData?.cover_image ||
                  savedTemplates.find((t) => t.id === loadedTemplateId)?.cover_image)
              ) {
                setClearCoverImage(true);
              } else {
                setCoverPreview(null);
              }
            }}
          />

          {(coverPreview || (initialData?.cover_image && !clearCoverImage)) && !clearCoverImage && (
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
        <div className="border-ink/25 border-t-2 border-dashed pt-6 dark:border-zinc-600">
          <MultiImageUploadSection
            label="Merch Infographics / Menus (Optional)"
            description="Upload full price sheets or table menu graphics (up to 10 images)."
            maxImages={10}
            dropzoneLabel="Drop merch infographics here or click to browse"
            error={errors.infographics}
            aspectRatioClass="aspect-[3/4]"
            sliderRows={1}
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
            existingImagesLabel={
              loadedTemplateId ? 'Template Infographics' : 'Existing Infographics'
            }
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
        </div>

        {/* Merch / Portfolio Photos */}
        <div className="border-ink/25 border-t-2 border-dashed pt-6 dark:border-zinc-600">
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
        </div>

        {/* Save as Template option */}
        {!isEditMode && savedTemplates.length < 5 && (
          <div className="border-ink/25 border-t-2 border-dashed pt-6 dark:border-zinc-600">
            <div className="border-ink space-y-3 border-2 bg-zinc-50 p-3.5 shadow-[3px_3px_0_var(--ink)] sm:p-4 dark:bg-zinc-800/50">
              <label className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={saveAsTemplate}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSaveAsTemplate(checked);
                      if (checked && !saveTemplateName.trim() && name.trim()) {
                        setSaveTemplateName(name.trim().slice(0, 40));
                      }
                    }}
                    className="accent-accent h-4 w-4 shrink-0 cursor-pointer"
                  />
                  <BookmarkPlus className="text-accent dark:text-accent-soft h-4 w-4 shrink-0" />
                  <span className="font-display text-xs font-bold tracking-wider uppercase">
                    Save as Template
                  </span>
                </span>
                <Badge variant="outline" size="sm" className="shrink-0">
                  {savedTemplates.length}/5
                </Badge>
              </label>

              {saveAsTemplate && (
                <div className="border-ink/20 border-t-2 border-dashed pt-3 dark:border-zinc-600">
                  <FormField
                    label="Template Name"
                    htmlFor="save-template-name"
                    required
                    count={saveTemplateName.length}
                    maxCount={40}
                  >
                    <TextInput
                      id="save-template-name"
                      value={saveTemplateName}
                      onChange={(e) => {
                        setSaveTemplateName(e.target.value);
                        if (errors.save_template_name) {
                          setErrors((prev) => ({ ...prev, save_template_name: '' }));
                        }
                      }}
                      placeholder="e.g., Main Merch Setup"
                      maxLength={40}
                      error={errors.save_template_name}
                    />
                  </FormField>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Actions */}
        <FormActions
          borderTop
          isSubmitting={isPending}
          submitLabel={
            isEditMode ? (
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
