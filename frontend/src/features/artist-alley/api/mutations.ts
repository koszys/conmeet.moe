'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import type { PaginatedResponse } from '@/shared/types/pagination';
import { artistKeys } from './queries';
import type {
  ArtistEntry,
  ArtistEntryDetail,
  ArtistFavoriteToggleResponse,
  ArtistTemplate,
} from '../types';

export function useCreateArtist(conventionSlug: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      return api
        .post(`api/v1/conventions/${conventionSlug}/artist-alley/`, { body: formData })
        .json<ArtistEntry>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.lists() });
    },
  });
}

export function useUpdateArtist(artistId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      return api
        .patch(`api/v1/artist-alley/${artistId}/`, { body: formData })
        .json<ArtistEntryDetail>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.all });
    },
  });
}

export function useDeleteArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (artistId: number) => {
      await api.delete(`api/v1/artist-alley/${artistId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.all });
    },
  });
}

export function useToggleFavoriteArtist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (artistId: number) => {
      return api
        .post(`api/v1/artist-alley/${artistId}/favorite/`)
        .json<ArtistFavoriteToggleResponse>();
    },
    onMutate: async (artistId: number) => {
      await queryClient.cancelQueries({ queryKey: artistKeys.all });

      queryClient.setQueriesData<PaginatedResponse<ArtistEntry>>(
        { queryKey: artistKeys.lists() },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            results: old.results.map((item) => {
              if (item.id === artistId) {
                const nextFav = !item.is_favorited;
                return {
                  ...item,
                  is_favorited: nextFav,
                  favorites_count: nextFav
                    ? item.favorites_count + 1
                    : Math.max(0, item.favorites_count - 1),
                };
              }
              return item;
            }),
          };
        }
      );

      queryClient.setQueryData<ArtistEntryDetail>(artistKeys.detail(artistId), (old) => {
        if (!old) return old;
        const nextFav = !old.is_favorited;
        return {
          ...old,
          is_favorited: nextFav,
          favorites_count: nextFav ? old.favorites_count + 1 : Math.max(0, old.favorites_count - 1),
        };
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.all });
    },
  });
}

export function useCreateArtistTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      return api.post('api/v1/artist-alley/templates/', { body: formData }).json<ArtistTemplate>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.templates() });
    },
  });
}

export function useUpdateArtistTemplate(templateId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (formData: FormData) => {
      return api
        .patch(`api/v1/artist-alley/templates/${templateId}/`, { body: formData })
        .json<ArtistTemplate>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.templates() });
    },
  });
}

export function useDeleteArtistTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateId: number) => {
      await api.delete(`api/v1/artist-alley/templates/${templateId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.templates() });
    },
  });
}

export function useSaveEntryAsTemplate(artistId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (templateName: string) => {
      return api
        .post(`api/v1/artist-alley/${artistId}/save-template/`, {
          json: { template_name: templateName },
        })
        .json<ArtistTemplate>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artistKeys.templates() });
    },
  });
}
