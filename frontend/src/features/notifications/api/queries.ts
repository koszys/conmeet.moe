'use client';

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import { api } from '@/shared/lib/api';
import type { PaginatedResponse } from '@/shared/types/pagination';

import type { Notification, UnreadCountResponse } from '../types';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (params: { page: number; unreadOnly: boolean }) =>
    ['notifications', 'list', params] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
};

export function useNotifications({
  page = 1,
  unreadOnly = false,
}: {
  page?: number;
  unreadOnly?: boolean;
}) {
  const { user } = useAuth();

  return useQuery({
    queryKey: notificationKeys.list({ page, unreadOnly }),
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      searchParams.set('page', String(page));
      if (unreadOnly) searchParams.set('unread', 'true');
      return api
        .get(`api/v1/notifications/?${searchParams.toString()}`)
        .json<PaginatedResponse<Notification>>();
    },
    enabled: Boolean(user),
  });
}

export function useUnreadNotificationCount() {
  const { user } = useAuth();

  return useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: async () => api.get('api/v1/notifications/unread-count/').json<UnreadCountResponse>(),
    enabled: Boolean(user),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}
