'use client';

import Link from 'next/link';
import { Check, CheckCircle2, MessageSquare, Reply, XCircle } from 'lucide-react';
import { IconButton } from '@/shared/components/ui';
import { cn } from '@/shared/lib/utils';

import type { Notification, NotificationType } from '../types';

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString();
}

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case 'reply':
      return <Reply className="h-4 w-4" />;
    case 'convention_request_approved':
    case 'meetup_deletion_approved':
      return <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
    case 'convention_request_rejected':
    case 'meetup_deletion_rejected':
      return <XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
    default:
      return <MessageSquare className="h-4 w-4" />;
  }
}

export function NotificationItem({
  notification,
  onMarkRead,
  marking,
}: {
  notification: Notification;
  onMarkRead: (id: number) => void;
  marking?: boolean;
}) {
  const handleNavigate = () => {
    if (!notification.is_read) {
      onMarkRead(notification.id);
    }
  };

  const content = (
    <div className="flex min-w-0 flex-1 items-start gap-3">
      <div
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center border-2 border-zinc-900 dark:border-zinc-50',
          notification.is_read
            ? 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            : 'bg-accent-pop/15 text-accent-pop'
        )}
      >
        <NotificationIcon type={notification.type} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {!notification.is_read && (
            <span
              aria-label="Unread"
              className="bg-accent-pop inline-block h-2 w-2 shrink-0 rounded-full"
            />
          )}
          <p
            className={cn(
              'text-sm leading-snug',
              notification.is_read
                ? 'font-medium text-zinc-700 dark:text-zinc-300'
                : 'font-bold text-zinc-900 dark:text-zinc-50'
            )}
          >
            {notification.title}
          </p>
        </div>

        {notification.body && (
          <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
            {notification.body}
          </p>
        )}

        <div className="mt-1.5 flex items-center gap-2">
          <p className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {formatRelativeTime(notification.created_at)}
          </p>
          {!notification.is_read && (
            <span className="border-ink bg-accent-pop border px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wider text-white uppercase">
              Unread
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="border-ink flex items-start justify-between gap-3 border-2 bg-white p-3.5 shadow-[3px_3px_0_var(--ink)] transition-colors dark:bg-zinc-900">
      {notification.link ? (
        <Link
          href={notification.link}
          onClick={handleNavigate}
          className="min-w-0 flex-1 hover:opacity-90"
        >
          {content}
        </Link>
      ) : (
        content
      )}

      {!notification.is_read && (
        <IconButton
          onClick={() => onMarkRead(notification.id)}
          disabled={marking}
          aria-label="Mark as read"
          title="Mark as read"
          className="h-8 w-8 shrink-0 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
        </IconButton>
      )}
    </div>
  );
}
