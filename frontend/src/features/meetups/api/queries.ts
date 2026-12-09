'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import type { PaginatedResponse } from '@/shared/types/pagination';
import type {
  AlbumSortOption,
  Meetup,
  MeetupAlbum,
  MeetupAlbumDetail,
  MeetupDetail,
  MeetupFilters,
  MeetupSettings,
} from '../types';

export const meetupKeys = {
  all: ['meetups'] as const,
  settings: () => [...meetupKeys.all, 'settings'] as const,
  lists: () => [...meetupKeys.all, 'list'] as const,
  list: (filters: MeetupFilters) => [...meetupKeys.lists(), filters] as const,
  details: () => [...meetupKeys.all, 'detail'] as const,
  detail: (id: number | string) => [...meetupKeys.details(), String(id)] as const,
};

export function useMeetupSettings() {
  return useQuery({
    queryKey: meetupKeys.settings(),
    queryFn: async () => {
      return api.get('api/v1/meetups/settings/').json<MeetupSettings>();
    },
    staleTime: 15 * 1000,
  });
}

export function useMeetups(filters: MeetupFilters = {}) {
  return useQuery({
    queryKey: meetupKeys.list(filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.date) searchParams.set('date', filters.date);
      if (typeof filters.official === 'boolean') {
        searchParams.set('official', String(filters.official));
      }
      if (filters.saved) searchParams.set('saved', 'true');
      if (filters.q) searchParams.set('q', filters.q);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.page_size) searchParams.set('page_size', String(filters.page_size));

      const queryStr = searchParams.toString();
      const basePath = filters.conventionSlug
        ? `api/v1/conventions/${filters.conventionSlug}/meetups/`
        : 'api/v1/meetups/';
      const endpoint = queryStr ? `${basePath}?${queryStr}` : basePath;

      return api.get(endpoint).json<PaginatedResponse<Meetup>>();
    },
    enabled: Boolean(filters.conventionSlug),
  });
}

export function useMeetup(id: number | string) {
  return useQuery({
    queryKey: meetupKeys.detail(id),
    queryFn: async () => {
      return api.get(`api/v1/meetups/${id}/`).json<MeetupDetail>();
    },
    enabled: Boolean(id),
  });
}

export const albumKeys = {
  all: ['albums'] as const,
  lists: () => [...albumKeys.all, 'list'] as const,
  list: (
    meetupId: number | string,
    sort: AlbumSortOption = 'newest',
    options?: { page?: number; page_size?: number }
  ) => [...albumKeys.lists(), String(meetupId), sort, options ?? {}] as const,
  details: () => [...albumKeys.all, 'detail'] as const,
  detail: (id: number | string) => [...albumKeys.details(), String(id)] as const,
};

export function useMeetupAlbums(
  meetupId: number | string,
  sort: AlbumSortOption = 'all',
  options?: { page?: number; page_size?: number }
) {
  return useQuery({
    queryKey: albumKeys.list(meetupId, sort, options),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const searchParams = new URLSearchParams({ sort });
      if (options?.page) searchParams.set('page', String(options.page));
      if (options?.page_size) searchParams.set('page_size', String(options.page_size));
      return api
        .get(`api/v1/meetups/${meetupId}/albums/?${searchParams.toString()}`)
        .json<PaginatedResponse<MeetupAlbum>>();
    },
    enabled: Boolean(meetupId),
    refetchOnMount: 'always',
  });
}

export function useAlbumDetail(id: number | string) {
  return useQuery({
    queryKey: albumKeys.detail(id),
    queryFn: async () => {
      return api.get(`api/v1/albums/${id}/`).json<MeetupAlbumDetail>();
    },
    enabled: Boolean(id) && id !== 'new' && !Number.isNaN(Number(id)),
  });
}
