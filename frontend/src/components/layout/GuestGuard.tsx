'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAppSelector } from '../../store/hooks';

/** Only allow redirects to our own pages (no open redirect). */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
}

/**
 * For the (auth) pages: someone who is already signed in (confirmed by `/auth/me`)
 * is sent on to the app instead of seeing the login form.
 */
export function GuestGuard({ children }: { children: ReactNode }) {
  const status = useAppSelector((state) => state.auth.status);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status === 'authenticated') router.replace(safeNext(searchParams.get('next')));
  }, [status, router, searchParams]);

  return children;
}
