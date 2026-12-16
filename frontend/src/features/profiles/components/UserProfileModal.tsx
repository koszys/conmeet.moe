'use client';

import { useState } from 'react';
import { Flag } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { ReportModal, type ReportTargetType } from '@/features/reports';
import {
  CloseButton,
  ExpandableImage,
  IconButton,
  Modal,
  SocialBadges,
  UserAvatar,
} from '@/shared/components/ui';

import { usePublicProfile } from '../api/queries';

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
  const hasSocialLinks = Object.values(profile?.social_links ?? {}).some(
    (url) => typeof url === 'string' && url.trim().length > 0
  );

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
            <ExpandableImage
              src={avatarUrl ?? ''}
              alt={displayName}
              ariaLabel={`Expand ${displayName} profile photo`}
              lightboxTitle={displayName}
              lightboxSubtitle={resolvedUsername ? `@${resolvedUsername}` : undefined}
              disabled={!avatarUrl}
              className="shrink-0 rounded-full"
            >
              <UserAvatar src={avatarUrl} alt={displayName} className="h-14 w-14 shrink-0" />
            </ExpandableImage>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {displayName}
                </h2>
                {profile?.role === 'admin' && (
                  <span className="border-ink bg-accent-pop font-display inline-block rounded-[2px] border-2 px-1.5 py-0.5 text-[10px] leading-none tracking-wide text-white uppercase shadow-[2px_2px_0_var(--ink)]">
                    Admin
                  </span>
                )}
              </div>
              {resolvedUsername && (
                <p className="mt-0.5 truncate text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  @{resolvedUsername}
                </p>
              )}
            </div>
          </div>

          <CloseButton onClose={onClose} size="sm" className="shrink-0" />
        </div>

        <div className="mt-5 border-t-2 border-zinc-200 pt-4 dark:border-zinc-700">
          <p className="mb-2.5 text-[11px] font-bold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            Social Links
          </p>

          {isLoading ? (
            <div className="h-8 animate-pulse bg-zinc-100 dark:bg-zinc-800" />
          ) : hasSocialLinks ? (
            <SocialBadges links={profile?.social_links} />
          ) : (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">No social links added yet.</p>
          )}
        </div>

        {canReport && (
          <div className="mt-4 flex justify-end">
            <IconButton
              onClick={() => setIsReportOpen(true)}
              aria-label="Report user"
              title="Report user"
              className="h-8 w-8 text-zinc-600 hover:text-rose-600 dark:text-zinc-300 dark:hover:text-rose-400"
            >
              <Flag className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        )}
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
