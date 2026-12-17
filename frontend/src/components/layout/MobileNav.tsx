'use client';

import { X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setMobileNavOpen } from '../../store/uiSlice';
import { Logo } from './Logo';
import { NavLinks } from './NavLinks';

/** Slide-in drawer that replaces the sidebar below lg. Closes on navigation, Esc and backdrop click. */
export function MobileNav() {
  const dispatch = useAppDispatch();
  const open = useAppSelector((state) => state.ui.mobileNavOpen);
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const close = () => dispatch(setMobileNavOpen(false));

  useFocusTrap(panelRef, open, close);

  useEffect(() => {
    dispatch(setMobileNavOpen(false));
  }, [pathname, dispatch]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="animate-fade-in absolute inset-0 bg-[#0b1628]/60" onClick={close} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className="animate-slide-in-left relative flex h-full w-72 max-w-[85vw] flex-col bg-sidebar px-3 py-5 shadow-2xl"
      >
        <div className="mb-8 flex items-center justify-between px-1.5 text-white">
          <Logo />
          <button
            type="button"
            onClick={close}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-sidebar-text outline-none hover:bg-white/5 hover:text-white focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <NavLinks onNavigate={close} />
      </div>
    </div>
  );
}
