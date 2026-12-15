'use client';

import Link from 'next/link';
import { UserRound } from 'lucide-react';
import { useAuth } from '@/features/auth';
import { useUnreadNotificationCount } from '@/features/notifications';
import { IconButton, iconButtonClasses, UserAvatar } from '@/shared/components/ui';

export function AccountButton({ onToggle }: { onToggle: () => void }) {
  const { user, loading } = useAuth();
  const { data: unreadData } = useUnreadNotificationCount();
  const hasUnread = (unreadData?.unread_count ?? 0) > 0;

  if (loading) return null;

  if (!user) {
    return (
      <Link href="/login" aria-label="Login" className={iconButtonClasses()}>
        <UserRound className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <div className="relative">
      <IconButton onClick={onToggle} aria-label="Account menu" className="flex overflow-hidden">
        <UserAvatar
          src={user.avatar_url}
          framed={false}
          className="h-full w-full"
          iconClassName="text-current"
        />
      </IconButton>
      {hasUnread && (
        <span
          aria-label="Unread notifications"
          className="bg-accent-pop pointer-events-none absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white dark:border-zinc-900"
        />
      )}
    </div>
  );
}
