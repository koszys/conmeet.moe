'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Calendar, Clock, HeartHandshake, MapPin, Sparkles } from 'lucide-react';
import {
  deleteConventionMapPin,
  findMapPinForTarget,
  MapPinPicker,
  upsertConventionMapPin,
  useConvention,
  type MapPinDraft,
} from '@/features/conventions';
import { isMeetupMutationLocked } from '@/features/conventions/utils/dates';
import {
  Alert,
  BackLink,
  FormActions,
  ImageUpload,
  CONBLOCK,
  CharCounter,
  TextArea,
  TextInput,
} from '@/shared/components/ui';
import { useHorizontalScrollAffordance } from '@/shared/hooks';
import { parseDate } from '@/shared/lib/dates';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { cn } from '@/shared/lib/utils';
import { useCreateMeetup, useMeetups, useUpdateMeetup } from '../../api';
import type { MeetupDetail } from '../../types';

interface MeetupFormProps {
  conventionSlug: string;
  initialData?: MeetupDetail;
  onSuccess?: (meetup: { id: number }) => void;
  onCancel?: () => void;
}

function toLocalDateAndTimes(isoString?: string | null): { date: string; time: string } {
  if (!isoString) return { date: '', time: '' };
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return { date: '', time: '' };
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

export function MeetupForm({ conventionSlug, initialData, onSuccess, onCancel }: MeetupFormProps) {
  const router = useRouter();
  const { data: convention } = useConvention(conventionSlug);
  const isEditing = Boolean(initialData);

  const createMutation = useCreateMeetup(conventionSlug);
  const updateMutation = useUpdateMeetup();

  const initialStart = toLocalDateAndTimes(initialData?.starts_at);
  const initialEnd = toLocalDateAndTimes(initialData?.ends_at);

  // Form State
  const [name, setName] = useState(initialData?.name || '');
  const [location, setLocation] = useState(initialData?.location || '');
  const [selectedDate, setSelectedDate] = useState(initialStart.date);
  const [startTime, setStartTime] = useState(initialStart.time || '12:00');
  const [endTime, setEndTime] = useState(initialEnd.time || '13:00');
  const [description, setDescription] = useState(() => {
    if (!initialData?.description) return '';
    // Strip basic html tags if description is html
    return initialData.description.replace(/<[^>]*>?/gm, '');
  });
  const [isOfficial, setIsOfficial] = useState(initialData?.is_official || false);
  const existingPin = findMapPinForTarget(convention, 'meetup', initialData?.id);
  const [mapPin, setMapPin] = useState<MapPinDraft | null>(() =>
    existingPin
      ? {
          map_id: existingPin.mapId,
          x_percent: existingPin.pin.x_percent,
          y_percent: existingPin.pin.y_percent,
        }
      : null
  );
  const { data: conventionMeetupsData } = useMeetups({ conventionSlug, page_size: 100 });
  const normalizedMeetupLoc = location.trim().toLowerCase();
  const matchedMeetupPin =
    !isEditing && !mapPin && convention?.maps && conventionMeetupsData?.results
      ? (conventionMeetupsData.results
          .filter(
            (m) =>
              normalizedMeetupLoc.length >= 2 &&
              (m.location || '').trim().toLowerCase() === normalizedMeetupLoc
          )
          .sort((a, b) => Number(Boolean(b.is_official)) - Number(Boolean(a.is_official)))
          .map((m) => findMapPinForTarget(convention, 'meetup', m.id))
          .find(Boolean) ?? null)
      : null;

  if (matchedMeetupPin && !mapPin) {
    setMapPin({
      map_id: matchedMeetupPin.mapId,
      x_percent: matchedMeetupPin.pin.x_percent,
      y_percent: matchedMeetupPin.pin.y_percent,
    });
  }

  // Generate convention days for easy 1-click day selection
  const conventionDays = useMemo(() => {
    if (!convention?.starts_at || !convention?.ends_at) return [];
    try {
      const start = parseDate(convention.starts_at);
      const end = parseDate(convention.ends_at);
      const days: { dateStr: string; dayNumber: number; label: string; weekday: string }[] = [];
      const current = new Date(start);

      let count = 0;
      while (current <= end && count < 14) {
        const dateStr = format(current, 'yyyy-MM-dd');
        const weekday = format(current, 'EEE');
        const label = format(current, 'MMM d');
        days.push({ dateStr, dayNumber: count + 1, label, weekday });
        current.setDate(current.getDate() + 1);
        count++;
      }
      return days;
    } catch {
      return [];
    }
  }, [convention?.starts_at, convention?.ends_at]);

  // Pre-fill selectedDate with Day 1 when convention loads if creating new meetup
  if (!isEditing && !selectedDate && conventionDays.length > 0) {
    setSelectedDate(conventionDays[0].dateStr);
  }

  const { ref: daysRef, maskStyle: daysMaskStyle } = useHorizontalScrollAffordance();

  const handleStartTimeChange = (newStartTime: string) => {
    setStartTime(newStartTime);
    if (errors.time) setErrors((prev) => ({ ...prev, time: '' }));

    // Automatically suggest end time 1 hour after start time
    if (newStartTime) {
      const [h, m] = newStartTime.split(':').map(Number);
      if (!isNaN(h) && !isNaN(m)) {
        const nextH = (h + 1) % 24;
        const pad = (n: number) => String(n).padStart(2, '0');
        setEndTime(`${pad(nextH)}:${pad(m)}`);
      }
    }
  };

  const applyDuration = (minutes: number) => {
    if (!startTime) return;
    const [h, m] = startTime.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) return;
    const totalMinutes = h * 60 + m + minutes;
    const endH = Math.floor(totalMinutes / 60) % 24;
    const endM = totalMinutes % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    setEndTime(`${pad(endH)}:${pad(endM)}`);
    if (errors.time) setErrors((prev) => ({ ...prev, time: '' }));
  };

  // Image Upload State
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(
    initialData?.image || initialData?.image_thumb || null
  );
  const [imageLayout, setImageLayout] = useState<'banner' | 'poster'>(
    initialData?.image_layout || 'banner'
  );
  const [clearImage, setClearImage] = useState(false);

  // Errors & Loading
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const handleImageSelect = (file: File) => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    const preview = URL.createObjectURL(file);
    setImageFile(file);
    setImagePreview(preview);
    setClearImage(false);

    if (typeof window !== 'undefined') {
      const img = new window.Image();
      img.onload = () => {
        if (img.naturalHeight > img.naturalWidth * 1.05) {
          setImageLayout('poster');
        } else {
          setImageLayout('banner');
        }
      };
      img.src = preview;
    }
  };

  const handleImageRemove = () => {
    if (imagePreview && imagePreview.startsWith('blob:')) {
      URL.revokeObjectURL(imagePreview);
    }
    setImageFile(null);
    setImagePreview(null);
    if (isEditing && (initialData?.image || initialData?.image_thumb)) {
      setClearImage(true);
    }
  };

  const handleUndoImageRemove = () => {
    setClearImage(false);
    setImagePreview(initialData?.image || initialData?.image_thumb || null);
    setImageLayout(initialData?.image_layout || 'banner');
  };

  const handleBlur = (field: 'name' | 'location') => {
    if (field === 'name' && !name.trim()) {
      setErrors((prev) => ({ ...prev, name: 'Meetup title is required' }));
    }
    if (field === 'location' && !location.trim()) {
      setErrors((prev) => ({ ...prev, location: 'Location or meetup spot is required' }));
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Meetup title is required';
    if (!location.trim()) errs.location = 'Location or meetup spot is required';
    if (!selectedDate) errs.date = 'Please pick a convention day or date';
    if (!startTime) errs.time = 'Start time is required';
    if (!endTime) errs.time = 'End time is required';
    if (startTime && endTime && startTime === endTime) {
      errs.time = 'End time cannot be the same as start time';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    if (!validate()) return;

    try {
      const startDateTime = new Date(`${selectedDate}T${startTime}:00`);
      let endDateTime = new Date(`${selectedDate}T${endTime}:00`);

      // If end time is earlier than start time (e.g. overnight meetup), roll forward by 1 day
      if (endDateTime.getTime() <= startDateTime.getTime()) {
        endDateTime = new Date(endDateTime.getTime() + 24 * 60 * 60 * 1000);
      }

      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('location', location.trim());
      formData.append('starts_at', startDateTime.toISOString());
      formData.append('ends_at', endDateTime.toISOString());
      if (description.trim()) {
        formData.append('description', description.trim());
      }
      formData.append('is_official', isOfficial ? 'true' : 'false');
      formData.append('image_layout', imageLayout);
      if (imageFile) {
        formData.append('image', imageFile);
      } else if (clearImage) {
        formData.append('clear_image', 'true');
      }

      if (isEditing && initialData) {
        const updated = await updateMutation.mutateAsync({
          meetupId: initialData.id,
          formData,
        });
        if (mapPin) {
          await upsertConventionMapPin(conventionSlug, {
            ...mapPin,
            pin_type: 'meetup',
            target_id: updated.id,
            label: name.trim() || updated.name,
          }).catch(() => {});
        } else if (existingPin) {
          await deleteConventionMapPin(conventionSlug, 'meetup', updated.id).catch(() => {});
        }
        if (onSuccess) {
          onSuccess(updated);
        } else {
          router.push(`/conventions/${conventionSlug}/meetups/${updated.slug || updated.id}`);
        }
      } else {
        const created = await createMutation.mutateAsync(formData);
        if (mapPin) {
          await upsertConventionMapPin(conventionSlug, {
            ...mapPin,
            pin_type: 'meetup',
            target_id: created.id,
            label: name.trim() || created.name,
          }).catch(() => {});
        }
        if (onSuccess) {
          onSuccess(created);
        } else {
          router.push(`/conventions/${conventionSlug}/meetups/${created.slug || created.id}`);
        }
      }
    } catch (err: unknown) {
      const parsed = await parseApiFieldErrors(
        err,
        'Failed to save meetup. Please review your details and try again.'
      );
      const firstEntry = Object.entries(parsed)[0];
      const msg =
        parsed.non_field_errors ||
        (firstEntry ? `${firstEntry[0]}: ${firstEntry[1]}` : 'Failed to save meetup.');
      setServerError(msg);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const isLocked = !isEditing && isMeetupMutationLocked(convention);

  if (isLocked) {
    return (
      <div className="border-ink border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
        <div className="mb-4">
          <BackLink href={`/conventions/${conventionSlug}/meetups`}>Back to Meetups</BackLink>
        </div>
        <div className="py-8 text-center">
          <h2 className="font-display text-lg font-bold uppercase sm:text-xl">
            Submissions Closed
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
            Meetups cannot be added more than one week after the convention has ended.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackLink
        href={
          isEditing && initialData
            ? `/conventions/${conventionSlug}/meetups/${initialData.slug || initialData.id}`
            : `/conventions/${conventionSlug}/meetups`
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
        {isEditing ? 'Back to Meetup' : 'Back to Meetups'}
      </BackLink>

      {/* Page Header */}
      <div>
        <span className="font-display text-accent-pop text-xs tracking-wider uppercase">
          {convention?.name || 'Convention'}
        </span>
        <h1 className="font-display text-2xl font-black tracking-wider uppercase sm:text-3xl">
          {isEditing ? 'Edit Meetup' : 'Post a Meetup'}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
          {isEditing
            ? 'Update the meetup details, schedule, or meetup location.'
            : 'Organize a cosplay meetup, photoshoot, franchise fan meetup, or panel.'}
        </p>
      </div>

      {serverError && (
        <Alert variant="error" className="p-4 text-sm shadow-[4px_4px_0_var(--ink)]">
          {serverError}
        </Alert>
      )}

      {/* Main Form Box */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="border-ink space-y-6 border-2 bg-white p-6 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900"
      >
        {/* Title */}
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="meetup-name"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Meetup Title <span className="text-accent">*</span>
            </label>
            <CharCounter current={name.length} max={120} />
          </div>
          <TextInput
            id="meetup-name"
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
            }}
            onBlur={() => handleBlur('name')}
            onClear={() => {
              setName('');
              setErrors((prev) => ({ ...prev, name: 'Meetup title is required' }));
            }}
            placeholder="e.g. Genshin Impact Cosplay Meetup, Chainsaw Man Fan Meetup"
            error={Boolean(errors.name)}
            wrapperClassName="mt-1.5"
          />
          {errors.name && (
            <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
              {errors.name}
            </p>
          )}
        </div>

        {/* Location */}
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="meetup-location"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Location / Meetup Spot <span className="text-accent">*</span>
            </label>
            <CharCounter current={location.length} max={150} />
          </div>
          <TextInput
            id="meetup-location"
            maxLength={150}
            icon={MapPin}
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              if (errors.location) setErrors((prev) => ({ ...prev, location: '' }));
            }}
            onBlur={() => handleBlur('location')}
            onClear={() => {
              setLocation('');
              setErrors((prev) => ({ ...prev, location: 'Location or meetup spot is required' }));
            }}
            placeholder="e.g. River Pavilion Meetup #1, Site #1, Room 402B"
            error={Boolean(errors.location)}
            wrapperClassName="mt-1.5"
          />
          {errors.location ? (
            <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
              {errors.location}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-300">
              Be specific so attendees know exactly where to assemble.
            </p>
          )}
        </div>

        <MapPinPicker
          conventionSlug={conventionSlug}
          pinType="meetup"
          value={mapPin}
          onChange={setMapPin}
          matchQuery={location}
        />

        {/* Meetup Day & Time Picker */}
        <div className="border-ink border-2 bg-zinc-50/70 p-3.5 shadow-[3px_3px_0_var(--ink)] sm:p-5 dark:bg-zinc-950/60">
          {/* Meetup Day */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-1.5 sm:gap-2">
              <label className="font-display flex items-center gap-1.5 text-xs tracking-wider uppercase">
                <Calendar className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-300" />
                Meetup Day <span className="text-accent">*</span>
              </label>
              {convention?.name && (
                <span className="truncate text-[11px] font-semibold text-zinc-500 dark:text-zinc-300">
                  {convention.name}
                </span>
              )}
            </div>

            {conventionDays.length > 0 ? (
              <div className="mt-2.5 space-y-2.5 sm:space-y-3">
                {/* Convention Day Quick Chips */}
                <div
                  ref={daysRef}
                  style={daysMaskStyle}
                  className="flex max-w-full min-w-0 scrollbar-none items-center gap-2 overflow-x-auto pt-1 pr-2 pb-1 sm:flex-wrap sm:overflow-visible sm:pr-0"
                >
                  {conventionDays.map((d) => {
                    const isSelected = selectedDate === d.dateStr;
                    return (
                      <button
                        key={d.dateStr}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d.dateStr);
                          if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                        }}
                        className={cn(
                          CONBLOCK,
                          'flex min-w-[78px] shrink-0 cursor-pointer flex-col items-center px-3 py-1.5 text-center transition-all sm:min-w-[82px] sm:px-3.5 sm:py-2',
                          isSelected
                            ? 'bg-accent-pop -translate-y-0.5 text-white shadow-[2px_2px_0_var(--ink)]'
                            : 'bg-white text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                        )}
                      >
                        <span className="text-[10px] font-bold tracking-tight uppercase opacity-85 sm:tracking-wider">
                          <span className="sm:hidden">
                            D{d.dayNumber} · {d.weekday}
                          </span>
                          <span className="hidden sm:inline">
                            Day {d.dayNumber} · {d.weekday}
                          </span>
                        </span>
                        <span className="text-xs font-black sm:text-sm">{d.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Custom Date Fallback */}
                <div className="flex flex-col gap-1.5 pt-1 text-xs sm:flex-row sm:items-center sm:gap-2">
                  <span className="font-semibold text-zinc-500 dark:text-zinc-300">
                    Or select another date:
                  </span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                    }}
                    className={cn(
                      'border-ink w-full max-w-full min-w-0 border-2 bg-white px-2.5 py-1.5 text-xs font-bold shadow-[2px_2px_0_var(--ink)] focus:outline-none sm:w-auto dark:bg-zinc-900',
                      errors.date && 'border-red-500 bg-red-50 dark:bg-red-950/30'
                    )}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    if (errors.date) setErrors((prev) => ({ ...prev, date: '' }));
                  }}
                  className={cn(
                    'border-ink w-full max-w-full min-w-0 border-2 bg-white px-3 py-2 text-sm font-bold shadow-[2px_2px_0_var(--ink)] focus:outline-none dark:bg-zinc-900',
                    errors.date && 'border-red-500 bg-red-50 dark:bg-red-950/30'
                  )}
                />
              </div>
            )}

            {errors.date && (
              <p className="mt-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                {errors.date}
              </p>
            )}
          </div>

          {/* Time Row */}
          <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Start Time */}
              <div className="min-w-0">
                <label
                  htmlFor="meetup-start-time"
                  className="font-display block text-xs tracking-wider uppercase"
                >
                  Start Time <span className="text-accent">*</span>
                </label>
                <div className="relative mt-1.5 min-w-0">
                  <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-300" />
                  <input
                    id="meetup-start-time"
                    type="time"
                    value={startTime}
                    onChange={(e) => handleStartTimeChange(e.target.value)}
                    className={cn(
                      'border-ink focus:border-accent-pop w-full max-w-full min-w-0 border-2 bg-white py-2.5 pr-3.5 pl-9 text-sm font-medium shadow-[2px_2px_0_var(--ink)] transition-colors focus:outline-none dark:bg-zinc-900',
                      errors.time && 'border-red-500 bg-red-50 dark:bg-red-950/30'
                    )}
                  />
                </div>
              </div>

              {/* End Time */}
              <div className="min-w-0">
                <label
                  htmlFor="meetup-end-time"
                  className="font-display block text-xs tracking-wider uppercase"
                >
                  End Time <span className="text-accent">*</span>
                </label>
                <div className="relative mt-1.5 min-w-0">
                  <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-300" />
                  <input
                    id="meetup-end-time"
                    type="time"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      if (errors.time) setErrors((prev) => ({ ...prev, time: '' }));
                    }}
                    className={cn(
                      'border-ink focus:border-accent-pop w-full max-w-full min-w-0 border-2 bg-white py-2.5 pr-3.5 pl-9 text-sm font-medium shadow-[2px_2px_0_var(--ink)] transition-colors focus:outline-none dark:bg-zinc-900',
                      errors.time && 'border-red-500 bg-red-50 dark:bg-red-950/30'
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Quick Duration */}
            <div className="mt-3.5">
              <span className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-300">
                Quick duration:
              </span>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                {[
                  { label: '30m', minutes: 30 },
                  { label: '1 hr', minutes: 60 },
                  { label: '1.5 hrs', minutes: 90 },
                  { label: '2 hrs', minutes: 120 },
                ].map((dur) => (
                  <button
                    key={dur.label}
                    type="button"
                    onClick={() => applyDuration(dur.minutes)}
                    className={cn(
                      CONBLOCK,
                      'w-full cursor-pointer bg-white px-1.5 py-1 text-center text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 sm:w-auto sm:px-2.5 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    )}
                  >
                    +{dur.label}
                  </button>
                ))}
              </div>
            </div>

            {errors.time && (
              <p className="mt-2 text-xs font-bold text-rose-600 dark:text-rose-400">
                {errors.time}
              </p>
            )}
          </div>
        </div>

        {/* Banner Image Upload */}
        <div>
          <ImageUpload
            id="meetup_image"
            label="Meetup Banner / Flyer (Optional)"
            description="Upload an official poster, meetup banner, or character artwork (Max 5MB)"
            previewUrl={imagePreview}
            onFileSelect={handleImageSelect}
            onRemove={handleImageRemove}
            canUndoRemove={Boolean(
              isEditing && clearImage && (initialData?.image || initialData?.image_thumb)
            )}
            onUndoRemove={handleUndoImageRemove}
            undoMessage="Image will be removed upon saving"
            aspectRatioClass={imageLayout === 'poster' ? 'aspect-[3/4] max-w-xs' : 'aspect-[16/9]'}
          />

          {/* Image Format Selector */}
          {(imagePreview || (initialData?.image && !clearImage)) && (
            <div className="border-ink mt-3 border-2 bg-zinc-50 p-3 shadow-[2px_2px_0_var(--ink)] sm:p-4 dark:bg-zinc-900">
              <span className="font-display block text-xs tracking-wider uppercase">
                Display Format
              </span>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-300">
                Choose how this image is displayed on the meetup page.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setImageLayout('poster')}
                  className={cn(
                    CONBLOCK,
                    'flex flex-col items-start p-3 text-left',
                    imageLayout === 'poster'
                      ? 'bg-accent/15 ring-accent font-bold ring-2'
                      : 'bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700/60'
                  )}
                >
                  <span className="font-display block text-xs tracking-wide uppercase">
                    Portrait Flyer (Vertical)
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug font-normal text-zinc-500 dark:text-zinc-300">
                    Featured vertical poster on the meetup page. Best for event flyers and manga
                    covers.
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setImageLayout('banner')}
                  className={cn(
                    CONBLOCK,
                    'flex flex-col items-start p-3 text-left',
                    imageLayout === 'banner'
                      ? 'bg-accent/15 ring-accent font-bold ring-2'
                      : 'bg-white hover:bg-zinc-100 dark:bg-zinc-800 dark:hover:bg-zinc-700/60'
                  )}
                >
                  <span className="font-display block text-xs tracking-wide uppercase">
                    Landscape Banner (Horizontal)
                  </span>
                  <span className="mt-1 block text-[11px] leading-snug font-normal text-zinc-500 dark:text-zinc-300">
                    Full-width 16:9 banner across the top of the meetup page. Best for landscape
                    banners and wide photos.
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="meetup-description"
              className="font-display block text-xs tracking-wider uppercase"
            >
              Description & Details (Optional)
            </label>
            <CharCounter current={description.length} max={1000} />
          </div>
          <TextArea
            id="meetup-description"
            rows={5}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Introduce the meetup! Include photoshoot schedules, rules for cosplay weapons/props, contact info, Discord invite, or social handles..."
            className="mt-1.5"
          />
        </div>

        {/* Meetup Type: Official vs Fan/Community */}
        <div>
          <label className="font-display block text-xs tracking-wider uppercase">
            Meetup Type <span className="text-red-500">*</span>
          </label>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-300">
            Choose whether this meetup is a fan-hosted event or an official con event:
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {/* Fan/Community Option */}
            <button
              type="button"
              onClick={() => setIsOfficial(false)}
              className={cn(
                CONBLOCK,
                'flex cursor-pointer flex-col items-start p-3.5 text-left transition-all',
                !isOfficial
                  ? '-translate-y-0.5 bg-zinc-900 text-white shadow-[3px_3px_0_var(--ink)] dark:bg-white dark:text-zinc-900'
                  : 'bg-white text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              )}
            >
              <div className="flex items-center gap-2">
                <HeartHandshake
                  className={cn(
                    'h-4 w-4 shrink-0',
                    !isOfficial ? 'text-accent-pop dark:text-pink-600' : 'text-zinc-500'
                  )}
                />
                <span className="font-display text-xs font-bold tracking-wider uppercase">
                  Fan/Community Meetup
                </span>
              </div>
              <p
                className={cn(
                  'mt-1 text-[11px] leading-relaxed',
                  !isOfficial
                    ? 'text-zinc-300 dark:text-zinc-600'
                    : 'text-zinc-500 dark:text-zinc-300'
                )}
              >
                Your community doesn&apos;t have an official meetup? Add it here!
              </p>
            </button>

            {/* Official Convention Option */}
            <button
              type="button"
              onClick={() => setIsOfficial(true)}
              className={cn(
                CONBLOCK,
                'flex cursor-pointer flex-col items-start p-3.5 text-left transition-all',
                isOfficial
                  ? 'bg-accent-pop -translate-y-0.5 text-white shadow-[3px_3px_0_var(--ink)]'
                  : 'bg-white text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              )}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 fill-current" />
                <span className="font-display text-xs font-bold tracking-wider uppercase">
                  Official Convention Meetup
                </span>
              </div>
              <p
                className={cn(
                  'mt-1 text-[11px] leading-relaxed',
                  isOfficial ? 'text-pink-100' : 'text-zinc-500 dark:text-zinc-300'
                )}
              >
                Official meetup/gathering as shown on the convention schedule.
              </p>
            </button>
          </div>
        </div>

        {/* Form Actions */}
        <FormActions
          submitLabel={
            isEditing ? (
              <>
                <span className="hidden sm:inline">Save Changes</span>
                <span className="sm:hidden">Save</span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Publish Meetup</span>
                <span className="sm:hidden">Publish</span>
              </>
            )
          }
          cancelHref={
            onCancel
              ? undefined
              : isEditing && initialData
                ? `/conventions/${conventionSlug}/meetups/${initialData.slug || initialData.id}`
                : `/conventions/${conventionSlug}/meetups`
          }
          onCancel={onCancel}
          isSubmitting={isSubmitting}
        />
      </form>
    </div>
  );
}
