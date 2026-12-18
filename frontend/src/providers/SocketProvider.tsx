'use client';

/**
 * Real-time notifications over Socket.IO (through the gateway).
 *
 *  - Connects only while a user is logged in; disconnects on logout.
 *  - `notification:new` → toast + bell badge at once (query cache), and the
 *    invoice lists and dashboard refresh.
 *  - Every (re)connect refetches the notifications once, so anything sent while
 *    the user was offline appears (it is already stored in MongoDB).
 *  - The access token expires after 15 min: a refused handshake (`UNAUTHORIZED`)
 *    refreshes the session once and reconnects. If that fails, the normal
 *    session-expired flow of the API client takes over.
 */

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { refreshSession } from '../api/authManager';
import { API_ORIGIN, IS_CROSS_ORIGIN_API } from '../api/config';
import { dashboardKeys } from '../features/dashboard/api';
import { invoiceKeys } from '../features/invoices/api';
import { notificationKeys } from '../features/notifications/api';
import { SocketStatusContext } from '../hooks/useSocketStatus';
import type { Notification, NotificationList } from '../services/types';
import { useAppSelector } from '../store/hooks';
import { useToast } from './ToastProvider';

/** Must match the gateway (`lib/constants.ts` SOCKET_EVENTS) and socket.auth. */
const NOTIFICATION_NEW = 'notification:new';
const UNAUTHORIZED = 'UNAUTHORIZED';
/** The bell shows the latest 20, like `GET /billing/notifications`. */
const LIST_LIMIT = 20;

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const userId = useAppSelector((state) =>
    state.auth.status === 'authenticated' ? state.auth.user?.id : undefined,
  );
  const queryClient = useQueryClient();
  const toast = useToast();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!userId) return;

    // The httpOnly cookie authenticates (withCredentials sends it to the API origin too).
    //  - Production: straight to the API domain (NEXT_PUBLIC_API_URL) on the default "/socket.io/" path.
    //  - Dev (same origin): Next rewrites "/socket.io"; no trailing slash, or Next would redirect
    //    "/socket.io/" before rewriting (see next.config.ts).
    const socket = IS_CROSS_ORIGIN_API
      ? io(API_ORIGIN, { withCredentials: true })
      : io({ path: '/socket.io', addTrailingSlash: false, withCredentials: true });
    const seen = new Set<string>();
    let refreshTried = false;

    socket.on('connect', () => {
      setConnected(true);
      refreshTried = false;
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('connect_error', async (error) => {
      setConnected(false);
      // Network errors: socket.io keeps retrying by itself. A refused handshake is final, so retry once after a refresh.
      if (error.message !== UNAUTHORIZED || refreshTried) return;
      refreshTried = true;
      if (await refreshSession()) socket.connect();
    });

    socket.on(NOTIFICATION_NEW, (notification: Notification) => {
      // Delivery is at-least-once: show each notification only once.
      if (seen.has(notification.id)) return;
      seen.add(notification.id);

      queryClient.setQueryData<NotificationList>(notificationKeys.all, (current) => {
        if (!current || current.items.some((item) => item.id === notification.id)) return current;
        return {
          items: [notification, ...current.items].slice(0, LIST_LIMIT),
          unreadCount: current.unreadCount + (notification.read ? 0 : 1),
        };
      });
      toast.info(notification.title, notification.message);
      void queryClient.invalidateQueries({ queryKey: invoiceKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    });

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [userId, queryClient, toast]);

  return <SocketStatusContext.Provider value={connected}>{children}</SocketStatusContext.Provider>;
}
