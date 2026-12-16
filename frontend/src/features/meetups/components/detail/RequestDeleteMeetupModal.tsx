'use client';

import { useState } from 'react';
import { Send } from 'lucide-react';
import {
  Alert,
  CloseButton,
  FormActions,
  FormField,
  Modal,
  TextArea,
} from '@/shared/components/ui';
import { parseApiFieldErrors } from '@/shared/lib/errors';
import { useRequestMeetupDeletion } from '../../api';

export interface RequestDeleteMeetupModalProps {
  meetup: { id: number; name: string };
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const MAX_REASON_LENGTH = 200;

export function RequestDeleteMeetupModal({
  meetup,
  isOpen,
  onClose,
  onSuccess,
}: RequestDeleteMeetupModalProps) {
  if (!isOpen) return null;
  return <RequestDeleteMeetupDialog meetup={meetup} onClose={onClose} onSuccess={onSuccess} />;
}

function RequestDeleteMeetupDialog({
  meetup,
  onClose,
  onSuccess,
}: Omit<RequestDeleteMeetupModalProps, 'isOpen'>) {
  const requestMutation = useRequestMeetupDeletion();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please provide an explanation for deleting this meetup.');
      return;
    }
    if (trimmed.length > MAX_REASON_LENGTH) {
      setError(`Explanation must be ${MAX_REASON_LENGTH} characters or fewer.`);
      return;
    }

    try {
      await requestMutation.mutateAsync({ meetupId: meetup.id, reason: trimmed });
      onSuccess();
    } catch (err: unknown) {
      const parsed = await parseApiFieldErrors(
        err,
        'Failed to submit deletion request. Please try again.'
      );
      setError(parsed.reason || parsed.non_field_errors || 'Failed to submit deletion request.');
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      preventClose={requestMutation.isPending}
      maxWidth="md"
      ariaLabel="Request Meetup Deletion"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-base tracking-wide text-zinc-900 uppercase sm:text-lg dark:text-zinc-100">
            Request Meetup Deletion
          </h2>
          <CloseButton onClick={onClose} disabled={requestMutation.isPending} />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Meetups cannot be deleted directly once posted. Submit a deletion request for{' '}
            <strong className="text-zinc-900 dark:text-white">{meetup.name}</strong> and an admin
            will review it.
          </p>

          {error && <Alert variant="error">{error}</Alert>}

          <FormField
            label="Reason for deletion"
            htmlFor="delete-request-reason"
            count={reason.length}
            maxCount={MAX_REASON_LENGTH}
            hint="Required. 200 characters or fewer."
          >
            <TextArea
              id="delete-request-reason"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g., Duplicate meetup/event cancelled"
              maxLength={MAX_REASON_LENGTH}
              rows={3}
              error={Boolean(error)}
            />
          </FormField>

          <FormActions
            onCancel={onClose}
            isSubmitting={requestMutation.isPending}
            submitIcon={<Send className="h-3.5 w-3.5" />}
            submitLabel={
              <>
                <span className="hidden sm:inline">Submit Request</span>
                <span className="sm:hidden">Submit</span>
              </>
            }
            submittingLabel="Submitting…"
            className="border-ink border-t-2 border-dashed pt-4"
          />
        </form>
      </div>
    </Modal>
  );
}
