'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { useAppDispatch } from '../../store/hooks';
import { setMobileNavOpen } from '../../store/uiSlice';
import { Logo } from './Logo';
import { NotificationBell } from './NotificationBell';
import { UserMenu } from './UserMenu';

export function Topbar() {
  const dispatch = useAppDispatch();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-bg/85 px-4 backdrop-blur-md md:px-6 lg:px-8 print:hidden">
      <button
        type="button"
        onClick={() => dispatch(setMobileNavOpen(true))}
        aria-label="Open navigation"
        className="focus-ring -ml-1 rounded-lg p-2 text-muted hover:bg-surface hover:text-text lg:hidden"
      >
        <Menu className="size-5" aria-hidden />
      </button>
      <Link href="/dashboard" className="focus-ring rounded-lg lg:hidden" aria-label="Billora home">
        <Logo showText={false} className="sm:hidden" />
        <Logo className="hidden sm:inline-flex" />
      </Link>

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}
