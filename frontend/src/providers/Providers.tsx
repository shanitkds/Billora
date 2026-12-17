'use client';

import { AuthProvider } from './AuthProvider';
import { QueryProvider } from './QueryProvider';
import { ReduxProvider } from './ReduxProvider';
import { SocketProvider } from './SocketProvider';
import { ToastProvider } from './ToastProvider';

/** Every app-wide provider, in dependency order. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ReduxProvider>
      <ToastProvider>
        <QueryProvider>
          <AuthProvider>
            <SocketProvider>{children}</SocketProvider>
          </AuthProvider>
        </QueryProvider>
      </ToastProvider>
    </ReduxProvider>
  );
}
