import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth';
import { NotificationsContent } from './_components/NotificationsContent';

export const metadata: Metadata = {
  title: 'Notifications',
  robots: { index: false, follow: false },
};

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <NotificationsContent />
    </RequireAuth>
  );
}
