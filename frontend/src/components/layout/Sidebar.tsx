'use client';

import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '../../lib/cn';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { toggleSidebar } from '../../store/uiSlice';
import { Logo } from './Logo';
import { NavLinks } from './NavLinks';

/** Desktop sidebar (lg+). Collapses to an icon rail; the choice is remembered. */
export function Sidebar() {
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector((state) => state.ui.sidebarCollapsed);

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar px-3 py-5 transition-[width] duration-200 lg:flex print:hidden',
        collapsed ? 'w-[76px]' : 'w-64',
      )}
    >
      <Link href="/dashboard" className="mb-8 flex items-center px-1.5 text-white outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-xl">
        <Logo showText={!collapsed} />
      </Link>

      <NavLinks collapsed={collapsed} />

      <button
        type="button"
        onClick={() => dispatch(toggleSidebar())}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className={cn(
          'mt-auto flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-sidebar-text transition-colors hover:bg-white/5 hover:text-white',
          'outline-none focus-visible:ring-2 focus-visible:ring-white/70',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? <ChevronsRight className="size-5" aria-hidden /> : <ChevronsLeft className="size-5" aria-hidden />}
        {!collapsed && 'Collapse'}
      </button>
    </aside>
  );
}
