import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSocketStatus } from '../../hooks/useSocketStatus';
import * as notificationService from '../../services/notificationService';
import type { NotificationList } from '../../services/types';

export const notificationKeys = {
  all: ['notifications'] as const,
};

/** Fallback only: while the socket is down, the bell checks this often (PLAN.md §5). */
const POLL_MS = 30_000;

export function useNotifications() {
  const live = useSocketStatus();
  return useQuery({
    queryKey: notificationKeys.all,
    queryFn: notificationService.list,
    refetchInterval: live ? false : POLL_MS,
    refetchIntervalInBackground: false,
  });
}

/** Marks everything read; the badge drops to 0 at once (optimistic) and rolls back on error. */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationService.markRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const previous = queryClient.getQueryData<NotificationList>(notificationKeys.all);
      if (previous) {
        queryClient.setQueryData<NotificationList>(notificationKeys.all, {
          unreadCount: 0,
          items: previous.items.map((item) => ({ ...item, read: true })),
        });
      }
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(notificationKeys.all, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
