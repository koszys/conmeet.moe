'use client';

import { keepPreviousData, useQuery, type UseQueryOptions } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import type { PaginatedResponse } from '@/shared/types/pagination';
import type { Freebie, FreebieFilters, FreebieSettings, Vendor } from '../types';

export const freebieKeys = {
  all: ['freebies'] as const,
  settings: () => [...freebieKeys.all, 'settings'] as const,
  lists: () => [...freebieKeys.all, 'list'] as const,
  list: (filters: FreebieFilters) => [...freebieKeys.lists(), filters] as const,
  details: () => [...freebieKeys.all, 'detail'] as const,
  detail: (id: number) => [...freebieKeys.details(), id] as const,
  allVendors: ['vendors'] as const,
  vendors: (conventionSlug?: string) => ['vendors', conventionSlug] as const,
};

export function useFreebies(filters: FreebieFilters = {}) {
  return useQuery({
    queryKey: freebieKeys.list(filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.convention) searchParams.set('convention', filters.convention);
      if (filters.vendor) searchParams.set('vendor', String(filters.vendor));
      if (filters.saved) searchParams.set('saved', 'true');
      if (filters.unclaimed) searchParams.set('unclaimed', 'true');
      if (filters.claimed) searchParams.set('claimed', 'true');
      if (filters.q) searchParams.set('q', filters.q);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.page_size) searchParams.set('page_size', String(filters.page_size));

      const queryStr = searchParams.toString();
      const endpoint = queryStr ? `api/v1/freebies/?${queryStr}` : 'api/v1/freebies/';
      return api.get(endpoint).json<PaginatedResponse<Freebie>>();
    },
  });
}

export function useVendors(
  conventionSlug?: string,
  options?: Omit<
    UseQueryOptions<Vendor[], Error, Vendor[], readonly ['vendors', string | undefined]>,
    'queryKey' | 'queryFn'
  >
) {
  return useQuery({
    queryKey: freebieKeys.vendors(conventionSlug),
    queryFn: async () => {
      const endpoint = conventionSlug
        ? `api/v1/vendors/?convention=${conventionSlug}`
        : 'api/v1/vendors/';
      return api.get(endpoint).json<Vendor[]>();
    },
    ...options,
  });
}

export function useFreebieSettings() {
  return useQuery({
    queryKey: freebieKeys.settings(),
    queryFn: async () => {
      return api.get('api/v1/freebies/settings/').json<FreebieSettings>();
    },
    staleTime: 15 * 1000,
  });
}
