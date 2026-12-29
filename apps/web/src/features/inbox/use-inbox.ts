import {
  NOTIFICATIONS_LIMIT,
  type NotificationDto,
  type NotificationFilter,
  type UpdateNotificationInput,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

const KEY = ['notifications'];
const path = (workspaceId: string) => `/workspaces/${workspaceId}/notifications`;

export function useNotifications(workspaceId: string, filter: NotificationFilter) {
  return useQuery({
    queryKey: [...KEY, workspaceId, filter],
    queryFn: () => api<NotificationDto[]>('GET', `${path(workspaceId)}?filter=${filter}`),
    refetchOnWindowFocus: 'always', // uzilib qolgan bo'lsa ham yangisi ko'rinadi
  });
}

/** Belgidagi son; ro'yxat cheklanganidan ko'pi "99+" bo'ladi. */
export function useUnreadCount(workspaceId: string): string | null {
  const count = useNotifications(workspaceId, 'unread').data?.length ?? 0;
  if (count === 0) return null;
  return count >= NOTIFICATIONS_LIMIT ? `${NOTIFICATIONS_LIMIT - 1}+` : String(count);
}

const FILTERS: Record<NotificationFilter, (n: NotificationDto) => boolean> = {
  all: (n) => !n.archivedAt,
  unread: (n) => !n.archivedAt && !n.readAt,
  archived: (n) => n.archivedAt !== null,
};

const withChanges = (
  notification: NotificationDto,
  { read, archived }: UpdateNotificationInput,
): NotificationDto => {
  const stamp = (isSet: boolean | undefined, current: string | null) =>
    isSet === undefined ? current : isSet ? new Date().toISOString() : null;
  return {
    ...notification,
    readAt: stamp(read, notification.readAt),
    archivedAt: stamp(archived, notification.archivedAt),
  };
};

type Change = {
  method: 'PATCH' | 'POST';
  url: string;
  body?: UpdateNotificationInput;
  /** Javobni kutmasdan ko'rsatiladigan holat */
  apply: (notification: NotificationDto) => NotificationDto;
};

/** O'zgarish hamma ro'yxatlarda darhol ko'rinadi, so'ng server holati qayta olinadi. */
export function useInboxActions(workspaceId: string) {
  const client = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: ({ method, url, body }: Change) => api<null>(method, url, body),
    onMutate: async ({ apply }) => {
      await client.cancelQueries({ queryKey: KEY });
      for (const filter of Object.keys(FILTERS) as NotificationFilter[]) {
        client.setQueryData<NotificationDto[]>([...KEY, workspaceId, filter], (list) =>
          list?.map(apply).filter(FILTERS[filter]),
        );
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: KEY }),
  });
  return {
    update: ({ id }: NotificationDto, body: UpdateNotificationInput) =>
      mutate({
        method: 'PATCH',
        url: `/notifications/${id}`,
        body,
        apply: (n) => (n.id === id ? withChanges(n, body) : n),
      }),
    markAllRead: () =>
      mutate({
        method: 'POST',
        url: `${path(workspaceId)}/read`,
        apply: (n) => (n.readAt ? n : withChanges(n, { read: true })),
      }),
    archiveRead: () =>
      mutate({
        method: 'POST',
        url: `${path(workspaceId)}/archive-read`,
        apply: (n) => (n.readAt && !n.archivedAt ? withChanges(n, { archived: true }) : n),
      }),
  };
}
