import type { Metadata } from 'next';
import { CommentThreadContent } from './_components/CommentThreadContent';

export const metadata: Metadata = {
  title: 'Comment Thread',
  robots: { index: false, follow: false },
};

export default async function CommentThreadPage({
  params,
}: {
  params: Promise<{ commentId: string }>;
}) {
  const { commentId } = await params;
  return <CommentThreadContent commentId={commentId} />;
}
