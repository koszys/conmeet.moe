'use client';

import { useState, type FormEvent } from 'react';
import { Flag } from 'lucide-react';
import { Button, CloseButton, Modal, StatusBanner } from '@/shared/components/ui';
import { parseApiFieldErrors } from '@/shared/lib/errors';

import { useCreateReport } from '../api/mutations';
import type { ReportReason, ReportTargetType } from '../types';

const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam or self-promotion' },
  { value: 'harassment', label: 'Harassment or abuse' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'impersonation', label: 'Impersonation' },
  { value: 'other', label: 'Other' },
];

export function ReportModal({
  isOpen,
  onClose,
  reportedUserId,
  reportedUsername,
  targetType = 'user',
  targetId,
}: {
  isOpen: boolean;
  onClose: () => void;
  reportedUserId?: number;
  reportedUsername?: string;
  targetType?: ReportTargetType;
  targetId?: number;
}) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const createReport = useCreateReport();

  const handleClose = () => {
    setErrorMessage(null);
    setSubmitted(false);
    setDetails('');
    setReason('spam');
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    try {
      await createReport.mutateAsync({
        reported_user_id: reportedUserId,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim(),
      });
      setSubmitted(true);
    } catch (err) {
      const parsed = await parseApiFieldErrors(err, 'Could not submit report. Please try again.');
      setErrorMessage(parsed.non_field_errors || 'Could not submit report. Please try again.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      maxWidth="sm"
      ariaLabel={`Report ${reportedUsername || 'user'}`}
      className="p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="border-ink flex h-8 w-8 shrink-0 items-center justify-center border-2 bg-rose-500/15 text-rose-600 dark:text-rose-400">
            <Flag className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm tracking-wide uppercase">
              Report {reportedUsername ? `@${reportedUsername}` : 'User'}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Reports are reviewed by moderators.
            </p>
          </div>
        </div>
        <CloseButton onClose={handleClose} size="sm" />
      </div>

      {submitted ? (
        <div className="space-y-4">
          <StatusBanner
            variant="success"
            message="Thank you. Your report has been submitted for review."
          />
          <div className="flex justify-end">
            <Button variant="primary" size="sm" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && <StatusBanner variant="error" message={errorMessage} />}

          <div>
            <label
              htmlFor="report-reason"
              className="mb-1.5 block text-xs font-bold tracking-wider text-zinc-700 uppercase dark:text-zinc-300"
            >
              Reason
            </label>
            <select
              id="report-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="border-ink w-full border-2 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100"
            >
              {REPORT_REASONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-details"
              className="mb-1.5 block text-xs font-bold tracking-wider text-zinc-700 uppercase dark:text-zinc-300"
            >
              Details (optional)
            </label>
            <textarea
              id="report-details"
              rows={3}
              maxLength={1000}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Add any helpful context..."
              className="border-ink w-full border-2 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" disabled={createReport.isPending}>
              {createReport.isPending ? 'Submitting...' : 'Submit Report'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
