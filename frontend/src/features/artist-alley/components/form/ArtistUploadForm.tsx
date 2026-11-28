'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Edit3, Palette } from 'lucide-react';
import {
  Alert,
  BackLink,
  CharCounter,
  CloseButton,
  CONBLOCK,
  FormActions,
  ImageUpload,
  PhotoDropzone,
  SocialLinksField,
  TextArea,
  TextInput,
  UndoButton,
} from '@/shared/components/ui';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import { formatSlugToTitle } from '@/features/conventions';
import { useConvention } from '@/features/conventions/data/api';
import { useArtistAlleySettings, useCreateArtist, useUpdateArtist } from '../../api';
import {
  ARTIST_TAGS,
  type ArtistEntryDetail,
  type ArtistInfographic,
  type ArtistPhoto,
  type SocialLinks,
} from '../../types';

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
  const { data: convention } = useConvention(conventionSlug);
  const { data: settings } = useArtistAlleySettings();
  const isEditMode = Boolean(initialData);
  const isUnmounted =
    !isEditMode &&
    (Boolean(convention?.unmount_artist_alley) || Boolean(settings?.unmount_all_artist_alley));

  const createMutation = useCreateArtist(conventionSlug);
  const updateMutation = useUpdateArtist(initialData?.id ?? 0);

  // Form State
  const [name, setName] = useState(initialData?.name || '');
  const [tableNumber, setTableNumber] = useState(initialData?.table_number || '');
  const [location, setLocation] = useState(initialData?.location || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [tags, setTags] = useState<string[]>(initialData?.tags || []);
  const [socialLinks, setSocialLinks] = useState<SocialLinks>(initialData?.social_links || {});
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(initialData?.cover_image || null);
  const [coverLayout, setCoverLayout] = useState<'banner' | 'poster'>(
    initialData?.cover_layout || 'banner'
  );
  const [clearCoverImage, setClearCoverImage] = useState(false);
  const [existingInfographics] = useState<ArtistInfographic[]>(initialData?.infographics || []);
  const [clearLegacyInfographic, setClearLegacyInfographic] = useState(false);
  const [deleteInfographicIds, setDeleteInfographicIds] = useState<Set<number>>(new Set());
  const [newInfographics, setNewInfographics] = useState<NewPhotoItem[]>([]);
  const [existingPhotos] = useState<ArtistPhoto[]>(initialData?.photos || []);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Record<string, string> = {};
    if (!name.trim()) {
      nextErrors.name = 'Artist or circle name is required.';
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

    if (isEditMode) {
      if (deletePhotoIds.size > 0) {
        formData.append('delete_photo_ids', Array.from(deletePhotoIds).join(','));
      }
      const trimmedCaptions: Record<string, string> = {};
      for (const p of existingPhotos) {
        if (!deletePhotoIds.has(p.id)) {
          trimmedCaptions[String(p.id)] = (existingCaptions[p.id] ?? '').trim();
        }
      }
      formData.append('existing_captions', JSON.stringify(trimmedCaptions));
    }

    if (newPhotos.length > 0) {
      formData.append('captions', JSON.stringify(newPhotos.map((p) => p.caption.trim())));
      newPhotos.forEach((p) => {
        formData.append('photos', p.file);
      });
    }

    try {
      if (isEditMode && initialData) {
        const updated = await updateMutation.mutateAsync(formData);
        if (onSuccess) {
          onSuccess();
        } else {
          router.push(`${alleyHref}/${updated.slug || initialData.slug || initialData.id}`);
        }
      } else {
        const created = await createMutation.mutateAsync(formData);
        if (onSuccess) {
          onSuccess();
        } else {
          router.push(`${alleyHref}/${created.slug || created.id}`);
        }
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
        className="border-ink space-y-6 border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900"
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

        {serverError && <Alert variant="error">{serverError}</Alert>}

        {/* Artist Name + Table + Hall */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="artist-name"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Artist / Circle Name <span className="text-red-500">*</span>
            </label>
            <TextInput
              id="artist-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
              }}
              placeholder="e.g., Miku Studio"
              maxLength={120}
              error={errors.name}
              wrapperClassName="mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="artist-table"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Booth Number
            </label>
            <TextInput
              id="artist-table"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="e.g., A-12"
              maxLength={40}
              wrapperClassName="mt-1.5"
            />
          </div>

          <div>
            <label
              htmlFor="artist-location"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Hall / Row Location
            </label>
            <TextInput
              id="artist-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Hall B, Row 4"
              maxLength={120}
              wrapperClassName="mt-1.5"
            />
          </div>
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
            canUndoRemove={Boolean(isEditMode && initialData?.cover_image && clearCoverImage)}
            onUndoRemove={() => {
              setClearCoverImage(false);
              setCoverPreview(initialData?.cover_image || null);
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
              if (isEditMode && initialData?.cover_image) {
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
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="font-display block text-xs tracking-wider uppercase">
                Merch Infographics / Menus (Optional)
              </span>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Upload full price sheets or table menu graphics (up to 10 images).
              </p>
            </div>
            <span
              className={cn(
                'shrink-0 font-mono text-xs font-bold',
                totalInfographicsCount >= 10
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-500 dark:text-zinc-200'
              )}
            >
              {totalInfographicsCount} / 10 Images
            </span>
          </div>

          <PhotoDropzone
            onFilesAdded={handleInfographicsAdded}
            currentCount={totalInfographicsCount}
            maxPhotos={10}
            label="Drop merch infographics here or click to browse"
            helperText="PNG, JPG, WEBP, HEIC"
            error={errors.infographics}
          />

          {isEditMode &&
            (existingInfographics.length > 0 || Boolean(initialData?.infographic_image)) && (
              <div className="space-y-2">
                <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                  Existing Infographics ({activeExistingInfographicsCount})
                </span>
                <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
                  {initialData?.infographic_image && (
                    <div className="border-ink relative aspect-[3/4] overflow-hidden border-2 bg-zinc-100 dark:bg-zinc-800">
                      <img
                        src={initialData.infographic_image_thumb || initialData.infographic_image}
                        alt="Merch infographic"
                        className={cn(
                          'h-full w-full object-cover transition-opacity',
                          clearLegacyInfographic && 'opacity-40 grayscale'
                        )}
                      />
                      {!clearLegacyInfographic ? (
                        <div className="absolute top-1.5 right-1.5">
                          <CloseButton
                            size="sm"
                            onClick={() => setClearLegacyInfographic(true)}
                            ariaLabel="Remove infographic"
                          />
                        </div>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-2">
                          <UndoButton onClick={() => setClearLegacyInfographic(false)} />
                        </div>
                      )}
                    </div>
                  )}
                  {existingInfographics.map((info) => {
                    const isMarkedDelete = deleteInfographicIds.has(info.id);
                    return (
                      <div
                        key={info.id}
                        className="border-ink relative aspect-[3/4] overflow-hidden border-2 bg-zinc-100 dark:bg-zinc-800"
                      >
                        <img
                          src={info.image_thumb || info.image}
                          alt="Merch infographic"
                          className={cn(
                            'h-full w-full object-cover transition-opacity',
                            isMarkedDelete && 'opacity-40 grayscale'
                          )}
                        />
                        {!isMarkedDelete ? (
                          <div className="absolute top-1.5 right-1.5">
                            <CloseButton
                              size="sm"
                              onClick={() => markDeleteExistingInfographic(info.id)}
                              ariaLabel="Remove infographic"
                            />
                          </div>
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-2">
                            <UndoButton onClick={() => undoDeleteExistingInfographic(info.id)} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          {newInfographics.length > 0 && (
            <div className="space-y-2">
              <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                {isEditMode ? 'New Infographics to Add' : 'Selected Infographics'} (
                {newInfographics.length})
              </span>
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
                {newInfographics.map((item, idx) => (
                  <div
                    key={item.id}
                    className="border-ink relative aspect-[3/4] overflow-hidden border-2 bg-zinc-200 dark:bg-zinc-800"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Infographic preview ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-1.5 right-1.5">
                      <CloseButton
                        size="sm"
                        onClick={() => removeNewInfographic(item.id)}
                        ariaLabel="Remove infographic"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Merch / Portfolio Photos */}
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <span className="font-display block text-xs tracking-wider uppercase">
                Merch & Portfolio Previews
              </span>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Upload your merch menu, prints, charms, or table display (up to 30 images).
              </p>
            </div>
            <span
              className={cn(
                'shrink-0 font-mono text-xs font-bold',
                totalPhotosCount >= 30
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-zinc-500 dark:text-zinc-200'
              )}
            >
              {totalPhotosCount} / 30 Images
            </span>
          </div>

          <PhotoDropzone
            onFilesAdded={handleFilesAdded}
            currentCount={totalPhotosCount}
            maxPhotos={30}
            label="Drop merch & art previews here or click to browse"
            helperText="PNG, JPG, WEBP, HEIC"
            error={errors.photos}
          />

          {/* Existing Photos (Edit Mode) */}
          {isEditMode && existingPhotos.length > 0 && (
            <div className="space-y-2">
              <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                Existing Images ({activeExistingCount})
              </span>
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
                {existingPhotos.map((photo) => {
                  const isMarkedDelete = deletePhotoIds.has(photo.id);
                  return (
                    <div
                      key={photo.id}
                      className="border-ink flex flex-col overflow-hidden border-2 bg-zinc-50 dark:bg-zinc-950"
                    >
                      <div className="relative aspect-square w-full bg-zinc-100 dark:bg-zinc-800">
                        <img
                          src={photo.image_thumb || photo.image}
                          alt={existingCaptions[photo.id] || photo.caption || 'Artist preview'}
                          className={cn(
                            'h-full w-full object-cover transition-opacity',
                            isMarkedDelete && 'opacity-40 grayscale'
                          )}
                        />
                        {!isMarkedDelete ? (
                          <div className="absolute top-1.5 right-1.5">
                            <CloseButton
                              size="sm"
                              onClick={() => markDeleteExistingPhoto(photo.id)}
                              ariaLabel="Remove image"
                            />
                          </div>
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-2">
                            <UndoButton onClick={() => undoDeleteExistingPhoto(photo.id)} />
                          </div>
                        )}
                      </div>
                      <div className="border-ink flex items-center gap-1 border-t bg-white pr-2 dark:bg-zinc-900">
                        <input
                          type="text"
                          value={existingCaptions[photo.id] ?? ''}
                          disabled={isMarkedDelete}
                          onChange={(e) => {
                            const val = e.target.value;
                            setExistingCaptions((prev) => ({ ...prev, [photo.id]: val }));
                          }}
                          placeholder="Caption / price (optional)"
                          maxLength={CAPTION_MAX_LENGTH}
                          className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-xs focus:outline-none disabled:cursor-not-allowed dark:text-zinc-100"
                        />
                        <CharCounter
                          current={(existingCaptions[photo.id] ?? '').length}
                          max={CAPTION_MAX_LENGTH}
                          className="shrink-0"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* New Photos */}
          {newPhotos.length > 0 && (
            <div className="space-y-2">
              <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
                {isEditMode ? 'New Images to Add' : 'Selected Images'} ({newPhotos.length})
              </span>
              <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3">
                {newPhotos.map((item, idx) => (
                  <div
                    key={item.id}
                    className="border-ink flex flex-col border-2 bg-zinc-50 dark:bg-zinc-950"
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                      <img
                        src={item.previewUrl}
                        alt={`Upload preview ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute top-1.5 right-1.5">
                        <CloseButton
                          size="sm"
                          onClick={() => removeNewPhoto(item.id)}
                          ariaLabel="Remove photo"
                        />
                      </div>
                    </div>
                    <div className="border-ink flex items-center gap-1 border-t bg-white pr-2 dark:bg-zinc-900">
                      <input
                        type="text"
                        value={item.caption}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewPhotos((prev) =>
                            prev.map((p) => (p.id === item.id ? { ...p, caption: val } : p))
                          );
                        }}
                        placeholder="Caption / price (optional)"
                        maxLength={CAPTION_MAX_LENGTH}
                        className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-xs focus:outline-none dark:text-zinc-100"
                      />
                      <CharCounter
                        current={item.caption.length}
                        max={CAPTION_MAX_LENGTH}
                        className="shrink-0"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <FormActions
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
