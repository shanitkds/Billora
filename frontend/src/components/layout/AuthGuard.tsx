'use client';

import { RotateCw, ServerCrash } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { loadUser } from '../../store/authSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { Button } from '../ui/Button';
import { Spinner } from '../ui/Spinner';
import { Logo } from './Logo';

/**
 * Protects every page of the (app) group (dashboard, invoices, customers, notifications).
 * Nothing of the app is rendered until `/auth/me` confirms the user:
 *  - loading         → full-screen loader
 *  - unauthenticated → redirect to /login (a deliberate logout navigates there itself)
 *  - error           → server unreachable: message + Retry (not treated as "logged out")
 *  - authenticated   → the page
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const { status, signedOut, error } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'unauthenticated' && !signedOut) {
      router.replace(`/login?reason=expired&next=${encodeURIComponent(pathname)}`);
    }
  }, [status, signedOut, router, pathname]);

  if (status === 'authenticated') return children;

  if (status === 'error') {
    return (
      <FullScreen>
        <div role="alert" className="flex max-w-sm flex-col items-center text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <ServerCrash className="size-7" aria-hidden />
          </div>
          <h1 className="font-display text-lg font-semibold">Can&apos;t reach the server</h1>
          <p className="mt-1 text-sm text-muted">{error}</p>
          <Button className="mt-5" onClick={() => dispatch(loadUser())} leftIcon={<RotateCw className="size-4" aria-hidden />}>
            Try again
          </Button>
        </div>
      </FullScreen>
    );
  }

  // loading, or unauthenticated while the redirect happens
  return (
    <FullScreen>
      <div className="flex flex-col items-center gap-4" role="status" aria-live="polite">
        <Logo className="text-text" />
        <Spinner className="size-5 text-primary" />
        <span className="sr-only">Checking your session…</span>
      </div>
    </FullScreen>
  );
}

function FullScreen({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-1 items-center justify-center bg-surface/60 p-6">{children}</div>;
}
