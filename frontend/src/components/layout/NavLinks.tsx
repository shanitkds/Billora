'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useNotifications } from '../../features/notifications/api';
import { cn } from '../../lib/cn';
import { isActive, NAV_ITEMS } from './navItems';

/** The main navigation, shared by the desktop sidebar and the mobile drawer. */
export function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data: notifications } = useNotifications();
  const unread = notifications?.unreadCount ?? 0;

  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        const badge = href === '/notifications' && unread > 0 ? unread : 0;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              'group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-white/70',
              active ? 'bg-sidebar-active text-white' : 'text-sidebar-text hover:bg-white/5 hover:text-white',
              collapsed && 'justify-center px-0',
            )}
          >
            {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#7aaceb]" aria-hidden />}
            <Icon className="size-5 shrink-0" aria-hidden />
            {!collapsed && <span className="flex-1">{label}</span>}
            {badge > 0 && (
              <span
                className={cn(
                  'rounded-full bg-[#ef4444] px-1.5 text-[11px] leading-5 font-semibold text-white',
                  collapsed && 'absolute top-1 right-1 min-w-4 px-1 text-[10px] leading-4',
                )}
              >
                {badge > 99 ? '99+' : badge}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
