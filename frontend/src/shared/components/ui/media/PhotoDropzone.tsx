'use client';

import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { cn } from '@/shared/lib/utils';

export interface PhotoDropzoneProps {
  onFilesAdded: (files: FileList | null) => void;
  currentCount: number;
  maxPhotos?: number;
  label?: string;
  helperText?: string;
  error?: string;
}

/**
 * Reusable drag-and-drop / click-to-browse photo upload zone for galleries.
 */
export function PhotoDropzone({
  onFilesAdded,
  currentCount,
  maxPhotos = 30,
  label = 'Drop photos here or click to browse',
  helperText,
  error,
}: PhotoDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    onFilesAdded(e.dataTransfer.files);
  };

  return (
    <div>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'border-ink cursor-pointer border-2 border-dashed p-6 text-center transition-colors sm:p-8',
          isDragging
            ? 'border-accent bg-accent-soft/20'
            : 'bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-950/60 dark:hover:bg-zinc-800/70',
          error && 'border-red-500'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,.heic,.heif"
          onChange={(e) => {
            onFilesAdded(e.target.files);
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }
          }}
          className="hidden"
        />
        <UploadCloud className="text-accent dark:text-accent-soft mx-auto h-9 w-9" />
        <p className="font-display mt-2 text-xs tracking-wider uppercase sm:text-sm">{label}</p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {helperText || `PNG, JPG, WEBP, HEIC · ${currentCount} / ${maxPhotos} selected`}
        </p>
      </div>
      {error && <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}
