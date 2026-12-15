'use client';

import { useMutation } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';

import type { CreateReportPayload } from '../types';

export function useCreateReport() {
  return useMutation({
    mutationFn: async (payload: CreateReportPayload) =>
      api.post('api/v1/reports/', { json: payload }).json<{ id: number; status: string }>(),
  });
}
