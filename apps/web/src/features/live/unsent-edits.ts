import { fromBase64, toBase64 } from './bytes';

// Kalitda foydalanuvchi ham bor: shu brauzerdan kirgan boshqa odamga birovning matni ochilmaydi
const prefixOf = (userId: string, pageId: string) => `nova:unsent:${userId}:${pageId}:`;
/** Har oyna o'z yozuviga ega: bir sahifani ochgan ikki oyna bir-birinikini bosib ketmaydi. */
const windowId = Math.random().toString(36).slice(2);

/** Serverga yetib bormagan tahrir brauzerda qoladi va sahifa keyingi ochilganda yuboriladi. */
export function keepUnsent(userId: string, pageId: string, update: Uint8Array): boolean {
  try {
    localStorage.setItem(prefixOf(userId, pageId) + windowId, toBase64(update));
    return true;
  } catch {
    return false; // joy tugagan yoki saqlash taqiqlangan
  }
}

/** Shu sahifaning saqlab qo'yilgan tahrirlari: kaliti va o'zi. */
export function findUnsent(userId: string, pageId: string): [key: string, update: Uint8Array][] {
  try {
    const prefix = prefixOf(userId, pageId);
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .map((key) => [key, fromBase64(localStorage.getItem(key)!)]);
  } catch {
    return [];
  }
}

export function dropUnsent(userId: string, pageId: string, keys: string[]): void {
  try {
    for (const key of [prefixOf(userId, pageId) + windowId, ...keys]) localStorage.removeItem(key);
  } catch {
    // saqlash taqiqlangan: o'chiradigan narsa ham yo'q
  }
}
