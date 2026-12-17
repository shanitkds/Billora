'use client';

import { AuthProvider } from './AuthProvider';
import { QueryProvider } from './QueryProvider';
import { ReduxProvider } from './ReduxProvider';
import { ToastProvider } from './ToastProvider';

/** Every app-wide provider, in dependency order. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ReduxProvider>
      <ToastProvider>
        <QueryProvider>
          <AuthProvider>{children}</AuthProvider>
        </QueryProvider>
      </ToastProvider>
    </ReduxProvider>
  );
}
