'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/lib/api';
import { commentKeys } from './queries';
import type { CommentItemData, CommentTargetType, CreateCommentInput } from '../types';

function getCommentEndpoint(targetType: CommentTargetType, targetId: string | number) {
  if (targetType === 'meetup') return `api/v1/meetups/${targetId}/comments/`;
  if (targetType === 'album') return `api/v1/albums/${targetId}/comments/`;
  return `api/v1/artist-alley/${targetId}/comments/`;
}

function getCommentQueryKey(targetType: CommentTargetType, targetId: string | number) {
  if (targetType === 'meetup') return commentKeys.meetup(targetId);
  if (targetType === 'album') return commentKeys.album(targetId);
  return commentKeys.artist(targetId);
}

export function useCreateComment(targetType: CommentTargetType, targetId: string | number) {
  const queryClient = useQueryClient();
  const endpoint = getCommentEndpoint(targetType, targetId);
  const targetKey = getCommentQueryKey(targetType, targetId);

  return useMutation({
    mutationFn: async (input: CreateCommentInput) => {
      return api
        .post(endpoint, {
          json: {
            body: input.body,
            parent: input.parent ?? null,
          },
        })
        .json<CommentItemData>();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: targetKey });
      queryClient.invalidateQueries({ queryKey: [...commentKeys.all, 'thread'] });
    },
  });
}

export function useDeleteComment(targetType: CommentTargetType, targetId: string | number) {
  const queryClient = useQueryClient();
  const targetKey = getCommentQueryKey(targetType, targetId);

  return useMutation({
    mutationFn: async (commentId: number) => {
      await api.delete(`api/v1/comments/${commentId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: targetKey });
      queryClient.invalidateQueries({ queryKey: [...commentKeys.all, 'thread'] });
    },
  });
}
