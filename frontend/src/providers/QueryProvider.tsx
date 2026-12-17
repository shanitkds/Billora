'use client';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';
import { ApiError, getErrorMessage } from '../api/errors';
import { useToast } from './ToastProvider';

/** Client errors (4xx) will not change on retry; network and 5xx errors get up to 2 retries. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          // A first load that fails shows an inline ErrorState with Retry. A *background* refresh
          // that fails would be invisible (old data stays on screen), so tell the user here.
          // 401s are skipped: apiClient already refreshes the session or redirects to /login.
          onError: (error, query) => {
            if (query.state.data === undefined) return;
            if (error instanceof ApiError && error.status === 401) return;
            toast.error('Could not refresh data', getErrorMessage(error));
          },
        }),
        defaultOptions: {
          queries: { staleTime: 30_000, retry: shouldRetry, refetchOnWindowFocus: true },
          mutations: { retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      {children}
      {process.env.NODE_ENV === 'development' && <ReactQueryDevtools buttonPosition="bottom-left" />}
    </QueryClientProvider>
  );
}
