'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import {
  NotificationItem,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '@/features/notifications';
import { Button, EmptyState, FilterTab, Pagination } from '@/shared/components/ui';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const PAGE_SIZE = 10;

export function NotificationsContent() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const paginationRef = useRef<HTMLElement>(null);
  const paginationPosRef = useRef<number | null>(null);

  const { data, isLoading, isError } = useNotifications({ page, unreadOnly });
  const { data: unreadData } = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = unreadData?.unread_count ?? 0;
  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const notifications = data?.results ?? [];

  const handleTabChange = (nextUnreadOnly: boolean) => {
    setUnreadOnly(nextUnreadOnly);
    setPage(1);
  };

  const handlePageChange = (newPage: number) => {
    if (paginationRef.current) {
      paginationPosRef.current = paginationRef.current.getBoundingClientRect().top;
    }
    setPage(newPage);
  };

  useIsomorphicLayoutEffect(() => {
    if (paginationPosRef.current !== null && paginationRef.current) {
      const prevTop = paginationPosRef.current;
      paginationPosRef.current = null;
      const currentTop = paginationRef.current.getBoundingClientRect().top;
      const delta = currentTop - prevTop;
      if (Math.abs(delta) > 0.5) {
        window.scrollBy({ top: delta, behavior: 'instant' });
      }
    }
  }, [page]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight uppercase sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Activity on your meetups, comments, and submitted requests.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="mb-5 flex items-center gap-2">
        <FilterTab
          isActive={!unreadOnly}
          onClick={() => handleTabChange(false)}
          label="All"
          variant="pill"
        />
        <FilterTab
          isActive={unreadOnly}
          onClick={() => handleTabChange(true)}
          label="Unread"
          count={unreadCount > 0 ? unreadCount : undefined}
          variant="pill"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 animate-pulse border-2 border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
            />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Bell}
          title="Could not load notifications"
          description="Please try refreshing the page."
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
          description={
            unreadOnly
              ? 'You are all caught up!'
              : 'Replies, comments on your posts, and request updates will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onMarkRead={(id) => markRead.mutate(id)}
              marking={markRead.isPending && markRead.variables === notification.id}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination
          ref={paginationRef}
          currentPage={safePage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          className="mt-6"
        />
      )}
    </div>
  );
}
