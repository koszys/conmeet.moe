'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';

import type { PublicUserProfile } from '../types';

export function usePublicProfile(identifier: string | number | null | undefined, enabled = true) {
  const key = identifier !== null && identifier !== undefined ? String(identifier) : '';

  return useQuery({
    queryKey: ['users', 'profile', key],
    queryFn: async () =>
      api.get(`api/v1/users/${encodeURIComponent(key)}/`).json<PublicUserProfile>(),
    enabled: Boolean(key) && enabled,
    staleTime: 60_000,
  });
}
