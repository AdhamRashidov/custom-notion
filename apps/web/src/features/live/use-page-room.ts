import type { PersonHere } from '@nova/shared';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { live } from './live-connection';
import { PageRoom, type RoomState } from './page-room';

const rooms = new Map<string, PageRoom>();

export function roomOf(pageId: string): PageRoom {
  const open = rooms.get(pageId);
  if (open) return open;
  const room = new PageRoom(pageId, () => rooms.delete(pageId));
  rooms.set(pageId, room);
  return room;
}

/** Sahifaning umumiy hujjati. Bir sahifani ochgan hamma komponentlar bitta xonadan foydalanadi. */
export function usePageRoom(pageId: string): RoomState {
  const room = roomOf(pageId);
  return useSyncExternalStore(room.subscribe, room.getState, room.getState);
}

/** Sahifani ochib turgan boshqa odamlar; o'zining boshqa oynalari kirmaydi. */
export function useOthersHere(pageId: string): PersonHere[] {
  const { people } = usePageRoom(pageId);
  return useMemo(() => people.filter(({ userId }) => userId !== live.userId), [people]);
}

/** Huquq o'zgarganda yopilib qolgan sahifalar qayta so'raladi. */
export const retryClosedRooms = () => rooms.forEach((room) => room.retry());

/** Oyna yopilayotganda serverga yetib bormagan hamma narsa brauzerda qoladi. */
export function useKeepUnsentOnExit() {
  useEffect(() => {
    const keepAll = () => [...rooms.values()].map((room) => room.keep()).every(Boolean);
    const warn = (event: BeforeUnloadEvent) => {
      if (!keepAll()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', keepAll);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', keepAll);
    };
  }, []);
}
