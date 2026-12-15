'use client';

import { useState } from 'react';
import { ExternalLink, Flag } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ReportModal, type ReportTargetType } from '@/features/reports';
import { CloseButton, IconButton, Modal, UserAvatar } from '@/shared/components/ui';
import type { SocialLinks } from '@/shared/types/social';

import { usePublicProfile } from '../api/queries';

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = {
  instagram: 'Instagram',
  twitter: 'X / Twitter',
  tiktok: 'TikTok',
  bluesky: 'Bluesky',
  website: 'Website',
  other: 'Link',
};

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function UserProfileModal({
  isOpen,
  onClose,
  userId,
  username,
  fallbackDisplayName,
  fallbackAvatarUrl,
  targetType = 'user',
  targetId,
}: {
  isOpen: boolean;
  onClose: () => void;
  userId?: number | null;
  username?: string | null;
  fallbackDisplayName?: string | null;
  fallbackAvatarUrl?: string | null;
  targetType?: ReportTargetType;
  targetId?: number;
}) {
  const { user: currentUser } = useAuth();
  const [isReportOpen, setIsReportOpen] = useState(false);

  const identifier = userId ?? username ?? null;
  const { data: profile, isLoading } = usePublicProfile(identifier, isOpen);

  const resolvedId = profile?.id ?? userId ?? undefined;
  const resolvedUsername = profile?.username ?? username ?? undefined;
  const displayName =
    profile?.display_name || profile?.username || fallbackDisplayName || username || 'User';
  const avatarUrl = profile?.avatar_url || fallbackAvatarUrl || null;
  const socialEntries = Object.entries(profile?.social_links ?? {}).filter(
    ([, url]) => typeof url === 'string' && url.trim().length > 0
  ) as [keyof SocialLinks, string][];

  const canReport =
    Boolean(currentUser) && resolvedId !== undefined && currentUser?.id !== resolvedId;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="sm"
        ariaLabel={`${displayName} profile`}
        className="p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <UserAvatar src={avatarUrl} alt={displayName} className="h-14 w-14 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-base font-bold text-zinc-900 dark:text-zinc-50">
                {displayName}
              </h2>
              {resolvedUsername && (
                <p className="truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  @{resolvedUsername}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canReport && (
              <IconButton
                onClick={() => setIsReportOpen(true)}
                aria-label="Report user"
                title="Report user"
                className="h-8 w-8 text-zinc-600 hover:text-rose-600 dark:text-zinc-300 dark:hover:text-rose-400"
              >
                <Flag className="h-3.5 w-3.5" />
              </IconButton>
            )}
            <CloseButton onClose={onClose} size="sm" />
          </div>
        </div>

        <div className="mt-5 border-t-2 border-zinc-200 pt-4 dark:border-zinc-700">
          <p className="mb-2.5 text-[11px] font-bold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            Social Links
          </p>

          {isLoading ? (
            <div className="h-8 animate-pulse bg-zinc-100 dark:bg-zinc-800" />
          ) : socialEntries.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {socialEntries.map(([key, url]) => (
                <a
                  key={key}
                  href={normalizeUrl(url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-ink hover:text-accent-pop inline-flex items-center gap-1.5 border-2 bg-white px-2.5 py-1 text-xs font-bold text-zinc-800 transition-colors hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  <span>{SOCIAL_LABELS[key] ?? key}</span>
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">No social links added yet.</p>
          )}
        </div>
      </Modal>

      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        reportedUserId={resolvedId}
        reportedUsername={resolvedUsername}
        targetType={targetType}
        targetId={targetId}
      />
    </>
  );
}
