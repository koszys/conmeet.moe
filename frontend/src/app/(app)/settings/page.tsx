import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth';
import { AccountSettingsContent } from './_components/AccountSettingsContent';

export const metadata: Metadata = {
  title: 'Account Settings',
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <RequireAuth>
      <AccountSettingsContent />
    </RequireAuth>
  );
}
