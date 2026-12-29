import type { LiveChange } from '@nova/shared';
import { type QueryClient, type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { LOGOUT } from '@/features/auth/use-auth';
import { live } from './live-connection';
import { retryClosedRooms } from './use-page-room';

/** Ketma-ket kelgan xabarlar bitta so'rovga yig'iladi. */
const REFRESH_DELAY_MS = 150;

const PAGES: QueryKey[] = [['pages'], ['page'], ['trash'], ['surroundings']];

function staleKeys(change: LiveChange): QueryKey[] {
  switch (change.kind) {
    case 'pages':
      return PAGES;
    case 'database':
      return [['database', change.databaseId]];
    case 'notifications':
      return [['notifications']];
    case 'members':
    case 'access':
      return [
        ...PAGES,
        ['database'],
        ['share'],
        ['workspaces'],
        ['accounts'],
        ['members'],
        ['people'],
        ['notifications'],
      ];
  }
}

/** Eskirgan so'rovlarni yig'ib, bir martada qayta oladi. */
function createRefresher(client: QueryClient) {
  const stale = new Map<string, QueryKey>();
  let timer: number | undefined;
  const refresh = () => {
    timer = undefined;
    // O'zgarish serverga ketayotganda olingan ro'yxat uni ekrandan bir lahzaga olib qo'yadi
    if (client.isMutating() > 0) return schedule();
    for (const queryKey of stale.values()) void client.invalidateQueries({ queryKey });
    stale.clear();
  };
  const schedule = () => {
    timer ??= window.setTimeout(refresh, REFRESH_DELAY_MS);
  };
  return {
    add(keys: QueryKey[]) {
      for (const key of keys) stale.set(key.join(), key);
      schedule();
    },
    stop: () => window.clearTimeout(timer),
  };
}

type Identity = { userId: string | null | undefined; workspaceId: string | null };

/**
 * Shu oynani serverga ulaydi: boshqalar o'zgartirgan narsa sahifani yangilamasdan ko'rinadi.
 * `userId: undefined` = kimligi hali noma'lum, ulanmaydi.
 */
export function useLiveUpdates({ userId, workspaceId }: Identity) {
  const client = useQueryClient();

  useEffect(() => {
    const refresher = createRefresher(client);
    let wasReady = false;
    const stop = live.listen({
      onReady: () => {
        // Uzilib turgan paytdagi xabarlar o'tkazib yuborilgan
        if (wasReady) refresher.add(staleKeys({ kind: 'access' }));
        wasReady = true;
      },
      onMessage: (message) => {
        if (message.type !== 'changed') return;
        refresher.add(staleKeys(message.change));
        if (!['database', 'notifications'].includes(message.change.kind)) retryClosedRooms();
      },
      // Hisob so'rovi 401 oladi va login'ga olib boradi. Shu oynadan chiqilsa qayerga o'tishni logout hal qiladi
      onSignedOut: () => {
        if (client.isMutating({ mutationKey: LOGOUT }) > 0) return;
        void client.invalidateQueries({ queryKey: ['me'] });
      },
    });
    return () => {
      stop();
      refresher.stop();
    };
  }, [client]);

  useEffect(() => {
    if (userId !== undefined) live.identify({ userId, workspaceId });
  }, [userId, workspaceId]);
}
