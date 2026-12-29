'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2 } from 'lucide-react';
import {
  deleteConventionMapPin,
  findMapPinForTarget,
  MapPinPicker,
  upsertConventionMapPin,
  useConvention,
  type MapPinDraft,
} from '@/features/conventions';
import {
  Alert,
  BackLink,
  CharCounter,
  CONBLOCK,
  CONBLOCK_PRIMARY,
  TextArea,
  TextInput,
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';
import type { Freebie } from '../../types';
import { useUpdateFreebie } from '../../api/mutations';
import { BoothLocationField, ItemImageUpload, useVendorSuggestions, VendorPicker } from './';

export function EditFreebieForm({
  freebie,
  conventionSlug,
}: {
  freebie: Freebie;
  conventionSlug: string;
}) {
  const router = useRouter();
  const { data: convention } = useConvention(conventionSlug);
  const updateMutation = useUpdateFreebie();

  const [vendorName, setVendorName] = useState(freebie.vendor.name);
  const [name, setName] = useState(freebie.name);
  const [location, setLocation] = useState(freebie.location || '');
  const [requirements, setRequirements] = useState(freebie.requirements || '');
  const [description, setDescription] = useState(freebie.description || '');

  const existingPin = findMapPinForTarget(convention, 'freebie', freebie.id);
  const [mapPin, setMapPin] = useState<MapPinDraft | null>(() =>
    existingPin
      ? {
          map_id: existingPin.mapId,
          x_percent: existingPin.pin.x_percent,
          y_percent: existingPin.pin.y_percent,
        }
      : null
  );

  const [clearImage, setClearImage] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const suggestions = useVendorSuggestions({
    conventionSlug,
    selectedVendorName: vendorName,
    firstItemLocation: location,
    onSelectVendor: (canonicalName, autoLocation) => {
      setVendorName(canonicalName);
      if (autoLocation) {
        setLocation(autoLocation);
      } else if (suggestions.autoFilledFromVendor) {
        setLocation('');
      }
    },
    focusNextElementId: 'edit_item_name',
  });

  function handleFileSelect(file: File) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setClearImage(false);
  }

  function handleRemovePhoto() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setImageFile(null);
    setClearImage(true);
  }

  function validate() {
    const nextErrors: Record<string, string> = {};
    if (!vendorName.trim()) nextErrors.vendorName = 'Vendor / company name is required';
    else if (vendorName.trim().length > 50) nextErrors.vendorName = 'Max 50 characters';

    if (!name.trim()) nextErrors.name = 'Item name is required';
    else if (name.trim().length < 2) nextErrors.name = 'Item name must be at least 2 characters';
    else if (name.trim().length > 60) nextErrors.name = 'Max 60 characters';

    if (!location.trim()) nextErrors.location = 'Booth / hall location is required';
    else if (location.trim().length > 50) nextErrors.location = 'Max 50 characters';

    if (!requirements.trim()) nextErrors.requirements = 'Requirements are required';
    else if (requirements.trim().length > 200) nextErrors.requirements = 'Max 200 characters';

    if (description && description.trim().length > 300) {
      nextErrors.description = 'Max 300 characters';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);

    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('vendor_name', vendorName.trim());
    formData.append('location', location.trim());
    formData.append('requirements', requirements.trim());
    formData.append('description', description.trim());

    if (imageFile) formData.append('image', imageFile);
    else if (clearImage) formData.append('clear_image', 'true');

    try {
      await updateMutation.mutateAsync({ freebieId: freebie.id, formData });
      if (mapPin) {
        await upsertConventionMapPin(conventionSlug, {
          ...mapPin,
          pin_type: 'freebie',
          target_id: freebie.id,
          label: name.trim() || vendorName.trim(),
        }).catch(() => {});
      } else if (existingPin) {
        await deleteConventionMapPin(conventionSlug, 'freebie', freebie.id).catch(() => {});
      }
      router.push(`/conventions/${conventionSlug}/freebies`);
    } catch {
      setServerError('Failed to save changes. Please check your inputs and try again.');
    }
  }

  const currentDisplayPhoto =
    previewUrl || (!clearImage ? freebie.image_thumb || freebie.image : null);

  return (
    <div className="space-y-4">
      <BackLink href={`/conventions/${conventionSlug}/freebies`}>Back to Freebies</BackLink>

      <div className="border-ink border-2 bg-white p-5 shadow-[6px_6px_0_var(--ink)] sm:p-8 dark:bg-zinc-900">
        <div className="border-ink mb-6 border-b-2 pb-4">
          <h1 className="font-display text-xl font-bold tracking-wide uppercase sm:text-2xl dark:text-zinc-100">
            Edit Freebie Drop
          </h1>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
            Update booth location, requirements, map pin, or photo for this drop.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <VendorPicker
            id="edit_vendor_name"
            value={vendorName}
            onChange={setVendorName}
            onLocationAutoFill={setLocation}
            error={errors.vendorName}
            suggestions={suggestions}
          />

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="edit_item_name"
                className="font-display block text-xs tracking-wider uppercase"
              >
                Item Name <span className="text-accent">*</span>
              </label>
              <CharCounter current={name.length} max={60} />
            </div>
            <TextInput
              id="edit_item_name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onClear={() => setName('')}
              placeholder="e.g. Genshin Impact Acrylic Standee"
              error={Boolean(errors.name)}
              wrapperClassName="mt-1.5"
            />
            {errors.name && (
              <p className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                {errors.name}
              </p>
            )}
          </div>

          <BoothLocationField
            id="edit_location"
            value={location}
            onChange={setLocation}
            knownBooths={suggestions.knownBooths}
            error={errors.location}
          />

          <MapPinPicker
            conventionSlug={conventionSlug}
            pinType="freebie"
            value={mapPin}
            onChange={setMapPin}
            matchQuery={[location, vendorName]}
          />

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="edit_requirements"
                className="font-display block text-xs tracking-wider uppercase"
              >
                How to Get It (Requirements) <span className="text-accent">*</span>
              </label>
              <CharCounter current={requirements.length} max={200} />
            </div>
            <TextArea
              id="edit_requirements"
              rows={2}
              maxLength={200}
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder="e.g. Follow @HoYoverse on X and show badge"
              error={Boolean(errors.requirements)}
              className="mt-1.5"
            />
            {errors.requirements && (
              <p className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                {errors.requirements}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="edit_description"
                className="font-display block text-xs tracking-wider uppercase"
              >
                Additional Details / Notes
              </label>
              <CharCounter current={description.length} max={300} />
            </div>
            <TextArea
              id="edit_description"
              rows={2}
              maxLength={300}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Drops start at 11:00 AM, limited to 100/day"
              error={Boolean(errors.description)}
              className="mt-1.5"
            />
            {errors.description && (
              <p className="mt-1 text-xs font-bold text-rose-600 dark:text-rose-400">
                {errors.description}
              </p>
            )}
          </div>

          <ItemImageUpload
            id="edit_image_upload"
            label="Photo of Item (Optional)"
            previewUrl={currentDisplayPhoto}
            onFileSelect={handleFileSelect}
            onRemove={handleRemovePhoto}
            canUndoRemove={Boolean(clearImage && freebie.image)}
            onUndoRemove={() => setClearImage(false)}
            aspectRatioClass="aspect-[21/9] sm:aspect-video"
          />

          <div className="border-ink flex items-center justify-end gap-2.5 border-t-2 pt-4">
            <button
              type="button"
              onClick={() => router.push(`/conventions/${conventionSlug}/freebies`)}
              disabled={updateMutation.isPending}
              className={cn(CONBLOCK, 'px-4 py-2 text-xs font-bold uppercase')}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className={cn(
                CONBLOCK_PRIMARY,
                'inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold uppercase'
              )}
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5 stroke-3" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
