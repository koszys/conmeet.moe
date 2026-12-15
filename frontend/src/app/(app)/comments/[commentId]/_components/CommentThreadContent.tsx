'use client';

import { useSearchParams } from 'next/navigation';
import { MessageSquare } from 'lucide-react';
import {
  CommentItem,
  useCommentThread,
  useCreateComment,
  useDeleteComment,
} from '@/features/comments';
import { BackLink, EmptyState } from '@/shared/components/ui';

function isSafeRelativePath(path: string | null): path is string {
  return Boolean(path && path.startsWith('/') && !path.startsWith('//'));
}

function CommentThreadBody({
  commentId,
  backParam,
}: {
  commentId: string;
  backParam: string | null;
}) {
  const { data, isLoading, isError } = useCommentThread(commentId);

  const targetType = data?.target_type ?? 'meetup';
  const targetId = data?.target_id ?? '';
  const createComment = useCreateComment(targetType, targetId);
  const deleteComment = useDeleteComment(targetType, targetId);

  const rawBack = isSafeRelativePath(backParam) ? backParam : data?.back_url || '/conventions';
  const backHref = rawBack.includes('#') ? rawBack : `${rawBack}#comments`;

  const handleReply = async (parentId: number, body: string) => {
    await createComment.mutateAsync({ body, parent: parentId });
  };

  const handleDelete = async (id: number) => {
    await deleteComment.mutateAsync(id);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <BackLink href={backHref} className="mb-4">
        Back to discussion
      </BackLink>

      <div className="mb-5 flex items-center gap-2 border-b-2 border-zinc-900 pb-3 dark:border-zinc-100">
        <MessageSquare className="h-5 w-5 text-zinc-800 dark:text-zinc-200" />
        <h1 className="font-display text-lg tracking-wide uppercase sm:text-xl">Comment Thread</h1>
      </div>

      {isLoading ? (
        <div className="h-32 animate-pulse border-2 border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      ) : isError || !data ? (
        <EmptyState
          icon={MessageSquare}
          title="Thread not found"
          description="This comment thread may have been deleted or is unavailable."
        />
      ) : (
        <CommentItem
          comment={data.comment}
          depth={0}
          onReply={handleReply}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}

export function CommentThreadContent({ commentId }: { commentId: string }) {
  const searchParams = useSearchParams();
  const backParam = searchParams.get('back');

  return <CommentThreadBody commentId={commentId} backParam={backParam} />;
}
