'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { api, apiTags } from '@/shared/lib/api';

import type {
  Convention,
  ConventionMapPin,
  ConventionMapPinType,
  ConventionRequestResponse,
} from '../types';

export function useConventions() {
  return useQuery({
    queryKey: apiTags.conventions,
    queryFn: async () => api.get('api/v1/conventions/').json<Convention[]>(),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useConvention(slug: string) {
  return useQuery({
    queryKey: apiTags.convention(slug),
    queryFn: async () => api.get(`api/v1/conventions/${slug}/`).json<Convention>(),
    enabled: Boolean(slug),
  });
}

export function useSubmitConventionRequest() {
  return useMutation({
    mutationFn: async (formData: FormData) => {
      return api
        .post('api/v1/conventions/requests/', {
          body: formData,
        })
        .json<ConventionRequestResponse>();
    },
  });
}

export interface UpsertMapPinPayload {
  map_id: number;
  pin_type: Exclude<ConventionMapPinType, 'landmark'>;
  target_id: number;
  label: string;
  x_percent: number;
  y_percent: number;
}

export async function upsertConventionMapPin(slug: string, payload: UpsertMapPinPayload) {
  return api
    .put(`api/v1/conventions/${slug}/map-pin/`, {
      json: payload,
    })
    .json<ConventionMapPin>();
}

export async function deleteConventionMapPin(
  slug: string,
  pinType: Exclude<ConventionMapPinType, 'landmark'>,
  targetId: number
) {
  return api.delete(
    `api/v1/conventions/${slug}/map-pin/?pin_type=${encodeURIComponent(pinType)}&target_id=${targetId}`
  );
}

export function findMapPinForTarget(
  convention: Convention | undefined,
  pinType: Exclude<ConventionMapPinType, 'landmark'>,
  targetId: number | undefined
): { mapId: number; pin: ConventionMapPin } | null {
  if (!convention?.maps || !targetId) return null;
  for (const map of convention.maps) {
    const pin = map.pins?.find((p) => p.pin_type === pinType && p.target_id === targetId);
    if (pin) return { mapId: map.id, pin };
  }
  return null;
}
