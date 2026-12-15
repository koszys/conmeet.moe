'use client';

import { useState, type ReactNode } from 'react';
import type { ReportTargetType } from '@/features/reports';
import { cn } from '@/shared/lib/utils';

import { UserProfileModal } from './UserProfileModal';

export function UserProfileTrigger({
  userId,
  username,
  displayName,
  avatarUrl,
  targetType = 'user',
  targetId,
  className,
  children,
}: {
  userId?: number | null;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  targetType?: ReportTargetType;
  targetId?: number;
  className?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);

  if (!userId && !username) {
    return <>{children}</>;
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className={cn(
          'inline-flex max-w-full min-w-0 cursor-pointer items-center text-left transition-opacity hover:opacity-80',
          className
        )}
      >
        {children}
      </button>

      <UserProfileModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        userId={userId}
        username={username}
        fallbackDisplayName={displayName}
        fallbackAvatarUrl={avatarUrl}
        targetType={targetType}
        targetId={targetId}
      />
    </>
  );
}
