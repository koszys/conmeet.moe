'use client';

import { CloseButton } from '../actions/CloseButton';
import { UndoButton } from '../actions/UndoButton';
import { CharCounter } from '../primitives/CharCounter';
import { ScrollableCardGrid } from '../primitives/ScrollableCardGrid';
import { PhotoDropzone } from './PhotoDropzone';
import { cn } from '@/shared/lib/utils';

export interface ExistingGalleryImage {
  id: number;
  image: string;
  image_thumb?: string | null;
  caption?: string;
}

export interface NewGalleryImageItem {
  id: string;
  file: File;
  previewUrl: string;
  caption?: string;
}

export interface MultiImageUploadSectionProps {
  label: string;
  description?: string;
  maxImages?: number;
  countUnit?: string;
  dropzoneLabel?: string;
  dropzoneHelperText?: string;
  error?: string;
  aspectRatioClass?: string;
  gridClassName?: string;
  sliderRows?: 1 | 2;
  isEditMode?: boolean;
  existingImages?: ExistingGalleryImage[];
  existingImagesLabel?: string;
  deletedIds?: Set<number>;
  onMarkDeleteExisting?: (id: number) => void;
  onUndoDeleteExisting?: (id: number) => void;
  newImages: NewGalleryImageItem[];
  newImagesLabel?: string;
  onFilesAdded: (files: FileList | null) => void;
  onRemoveNew: (id: string) => void;
  enableCaptions?: boolean;
  maxCaptionLength?: number;
  existingCaptions?: Record<number, string>;
  onExistingCaptionChange?: (id: number, value: string) => void;
  onNewCaptionChange?: (id: string, value: string) => void;
}

/**
 * Reusable multi-image upload section with counter, PhotoDropzone,
 * existing-image delete/undo grid, new-image preview grid, and optional captions.
 */
export function MultiImageUploadSection({
  label,
  description,
  maxImages = 30,
  countUnit = 'Images',
  dropzoneLabel = 'Drop images here or click to browse',
  dropzoneHelperText = 'PNG, JPG, WEBP, HEIC',
  error,
  aspectRatioClass = 'aspect-square',
  gridClassName = 'grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4',
  sliderRows = 2,
  isEditMode = false,
  existingImages = [],
  existingImagesLabel = 'Existing Images',
  deletedIds = new Set(),
  onMarkDeleteExisting,
  onUndoDeleteExisting,
  newImages,
  newImagesLabel,
  onFilesAdded,
  onRemoveNew,
  enableCaptions = false,
  maxCaptionLength = 100,
  existingCaptions = {},
  onExistingCaptionChange,
  onNewCaptionChange,
}: MultiImageUploadSectionProps) {
  const activeExistingCount = existingImages.filter((img) => !deletedIds.has(img.id)).length;
  const totalCount = activeExistingCount + newImages.length;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-2">
        <div>
          <span className="font-display block text-xs tracking-wider uppercase">{label}</span>
          {description && (
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{description}</p>
          )}
        </div>
        <span
          className={cn(
            'shrink-0 font-mono text-xs font-bold',
            totalCount >= maxImages
              ? 'text-amber-600 dark:text-amber-400'
              : 'text-zinc-500 dark:text-zinc-200'
          )}
        >
          {totalCount} / {maxImages} {countUnit}
        </span>
      </div>

      <PhotoDropzone
        onFilesAdded={onFilesAdded}
        currentCount={totalCount}
        maxPhotos={maxImages}
        label={dropzoneLabel}
        helperText={dropzoneHelperText}
        error={error}
      />

      {isEditMode && existingImages.length > 0 && (
        <div className="space-y-2">
          <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
            {existingImagesLabel} ({activeExistingCount})
          </span>
          <ScrollableCardGrid
            count={existingImages.length}
            minCountForSlider={sliderRows === 1 ? 3 : 5}
            rows={sliderRows}
            alwaysSlider
            mobileSliderColsClass="auto-cols-[minmax(130px,calc(50%-0.375rem))] sm:auto-cols-[minmax(145px,calc(33.333%-0.5rem))]"
            desktopSliderColsClass="md:auto-cols-[minmax(160px,calc(25%-0.95rem))]"
            fallbackGridClasses={gridClassName.replace(/^grid\s+grid-cols-1\s+/, '')}
          >
            {existingImages.map((img) => {
              const isMarkedDelete = deletedIds.has(img.id);
              const captionVal = existingCaptions[img.id] ?? img.caption ?? '';
              return (
                <div
                  key={img.id}
                  className="border-ink flex flex-col overflow-hidden border-2 bg-zinc-50 dark:bg-zinc-950"
                >
                  <div
                    className={cn('relative w-full bg-zinc-100 dark:bg-zinc-800', aspectRatioClass)}
                  >
                    <img
                      src={img.image_thumb || img.image}
                      alt={captionVal || 'Uploaded preview'}
                      className={cn(
                        'h-full w-full object-cover transition-opacity',
                        isMarkedDelete && 'opacity-40 grayscale'
                      )}
                    />
                    {!isMarkedDelete
                      ? onMarkDeleteExisting && (
                          <div className="absolute top-1.5 right-1.5">
                            <CloseButton
                              size="sm"
                              onClick={() => onMarkDeleteExisting(img.id)}
                              ariaLabel="Remove image"
                            />
                          </div>
                        )
                      : onUndoDeleteExisting && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 p-2">
                            <UndoButton onClick={() => onUndoDeleteExisting(img.id)} />
                          </div>
                        )}
                  </div>
                  {enableCaptions && (
                    <div className="border-ink flex items-center gap-1 border-t bg-white pr-1.5 dark:bg-zinc-900">
                      <input
                        type="text"
                        value={captionVal}
                        disabled={isMarkedDelete}
                        onChange={(e) => onExistingCaptionChange?.(img.id, e.target.value)}
                        placeholder="Caption / price (optional)"
                        maxLength={maxCaptionLength}
                        className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-[11px] placeholder:text-[10px] focus:outline-none disabled:cursor-not-allowed dark:text-zinc-100"
                      />
                      <CharCounter
                        current={captionVal.length}
                        max={maxCaptionLength}
                        className="shrink-0"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </ScrollableCardGrid>
        </div>
      )}

      {newImages.length > 0 && (
        <div className="space-y-2">
          <span className="font-display text-xs tracking-wider text-zinc-600 uppercase dark:text-zinc-300">
            {newImagesLabel || (isEditMode ? 'New Images to Add' : 'Selected Images')} (
            {newImages.length})
          </span>
          <ScrollableCardGrid
            count={newImages.length}
            minCountForSlider={sliderRows === 1 ? 3 : 5}
            rows={sliderRows}
            alwaysSlider
            mobileSliderColsClass="auto-cols-[minmax(130px,calc(50%-0.375rem))] sm:auto-cols-[minmax(145px,calc(33.333%-0.5rem))]"
            desktopSliderColsClass="md:auto-cols-[minmax(160px,calc(25%-0.95rem))]"
            fallbackGridClasses={gridClassName.replace(/^grid\s+grid-cols-1\s+/, '')}
          >
            {newImages.map((item, idx) => {
              const captionVal = item.caption ?? '';
              return (
                <div
                  key={item.id}
                  className="border-ink flex flex-col overflow-hidden border-2 bg-zinc-50 dark:bg-zinc-950"
                >
                  <div
                    className={cn(
                      'relative w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800',
                      aspectRatioClass
                    )}
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Upload preview ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute top-1.5 right-1.5">
                      <CloseButton
                        size="sm"
                        onClick={() => onRemoveNew(item.id)}
                        ariaLabel="Remove photo"
                      />
                    </div>
                  </div>
                  {enableCaptions && (
                    <div className="border-ink flex items-center gap-1 border-t bg-white pr-1.5 dark:bg-zinc-900">
                      <input
                        type="text"
                        value={captionVal}
                        onChange={(e) => onNewCaptionChange?.(item.id, e.target.value)}
                        placeholder="Caption / price (optional)"
                        maxLength={maxCaptionLength}
                        className="min-w-0 flex-1 bg-transparent px-1.5 py-1.5 text-[11px] placeholder:text-[10px] focus:outline-none dark:text-zinc-100"
                      />
                      <CharCounter
                        current={captionVal.length}
                        max={maxCaptionLength}
                        className="shrink-0"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </ScrollableCardGrid>
        </div>
      )}
    </div>
  );
}
