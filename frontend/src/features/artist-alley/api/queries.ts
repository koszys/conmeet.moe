'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import type { PaginatedResponse } from '@/shared/types/pagination';
import type {
  ArtistAlleySettings,
  ArtistEntry,
  ArtistEntryDetail,
  ArtistFilters,
  ArtistTemplate,
} from '../types';

export const artistKeys = {
  all: ['artist-alley'] as const,
  settings: () => [...artistKeys.all, 'settings'] as const,
  templates: () => [...artistKeys.all, 'templates'] as const,
  lists: () => [...artistKeys.all, 'list'] as const,
  list: (conventionSlug: string, filters: ArtistFilters = {}) =>
    [...artistKeys.lists(), conventionSlug, filters] as const,
  details: () => [...artistKeys.all, 'detail'] as const,
  detail: (artistId: number | string, conventionSlug?: string) =>
    [...artistKeys.details(), String(artistId), conventionSlug ?? ''] as const,
};

export function useArtistAlleySettings() {
  return useQuery({
    queryKey: artistKeys.settings(),
    queryFn: async () => {
      return api.get('api/v1/artist-alley/settings/').json<ArtistAlleySettings>();
    },
    staleTime: 15 * 1000,
  });
}

export function useConventionArtists(conventionSlug: string, filters: ArtistFilters = {}) {
  return useQuery({
    queryKey: artistKeys.list(conventionSlug, filters),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const searchParams = new URLSearchParams();
      if (filters.q) searchParams.set('q', filters.q);
      if (filters.tag) searchParams.set('tag', filters.tag);
      if (filters.tab && filters.tab !== 'all') searchParams.set('tab', filters.tab);
      if (filters.page) searchParams.set('page', String(filters.page));
      if (filters.page_size) searchParams.set('page_size', String(filters.page_size));

      const queryStr = searchParams.toString();
      const basePath = `api/v1/conventions/${conventionSlug}/artist-alley/`;
      const endpoint = queryStr ? `${basePath}?${queryStr}` : basePath;

      return api.get(endpoint).json<PaginatedResponse<ArtistEntry>>();
    },
    enabled: Boolean(conventionSlug),
  });
}

export function useArtistDetail(artistId: number | string, conventionSlug?: string) {
  return useQuery({
    queryKey: artistKeys.detail(artistId, conventionSlug),
    queryFn: async () => {
      const qs = conventionSlug ? `?convention=${encodeURIComponent(conventionSlug)}` : '';
      return api.get(`api/v1/artist-alley/${artistId}/${qs}`).json<ArtistEntryDetail>();
    },
    enabled: Boolean(artistId),
  });
}

export function useArtistTemplates(enabled = true) {
  return useQuery({
    queryKey: artistKeys.templates(),
    queryFn: async () => {
      return api.get('api/v1/artist-alley/templates/').json<ArtistTemplate[]>();
    },
    enabled,
  });
}
