'use client';

import type { RefObject } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Bell, LogOut, Settings } from 'lucide-react';
import { useUnreadNotificationCount } from '@/features/notifications';
import { UserAvatar } from '@/shared/components/ui';
import type { MeUser } from '@/shared/lib/api';

export interface AccountDropdownProps {
  user: MeUser;
  popupRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onLogout: () => void;
}

export function AccountDropdown({ user, popupRef, onClose, onLogout }: AccountDropdownProps) {
  const { data: unreadData } = useUnreadNotificationCount();
  const unreadCount = unreadData?.unread_count ?? 0;

  return createPortal(
    <div
      ref={popupRef}
      role="menu"
      aria-label="Account menu"
      className="border-ink fixed top-16 right-4 z-[70] w-52 rounded-none border-2 bg-white shadow-[3px_3px_0_var(--ink)] dark:bg-[#373b3e]"
    >
      {/* User Header */}
      <div className="border-ink flex items-center gap-2.5 border-b-2 border-dashed px-3.5 py-3">
        <UserAvatar src={user.avatar_url} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs leading-tight font-bold">
            {user.display_name || user.username}
          </p>
          <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-300">@{user.username}</p>
        </div>
      </div>

      {/* Menu Actions */}
      <div className="py-1">
        <Link
          href="/notifications"
          onClick={onClose}
          className="group hover:text-accent-pop flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
        >
          <span className="flex items-center gap-2.5">
            <Bell className="group-hover:text-accent-pop h-4 w-4 text-zinc-600 transition-colors dark:text-zinc-300" />
            <span>Notifications</span>
          </span>
          {unreadCount > 0 && (
            <span className="bg-accent-pop inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold text-white">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
        <Link
          href="/settings"
          onClick={onClose}
          className="group hover:text-accent-pop flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold tracking-wider uppercase transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
        >
          <Settings className="group-hover:text-accent-pop h-4 w-4 text-zinc-600 transition-colors dark:text-zinc-300" />
          <span>Settings</span>
        </Link>
      </div>

      {/* Logout Action */}
      <div className="border-ink border-t-2 border-dashed py-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout();
          }}
          className="group hover:text-accent-pop flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold tracking-wider uppercase transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
        >
          <LogOut className="group-hover:text-accent-pop h-4 w-4 text-zinc-600 transition-colors dark:text-zinc-300" />
          <span>Log out</span>
        </button>
      </div>
    </div>,
    document.body
  );
}
