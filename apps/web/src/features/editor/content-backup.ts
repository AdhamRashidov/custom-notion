import type { ContentBlock } from '@nova/shared';

/** Serverga yetib bormagan kontent: sahifa yopilganda yoziladi, keyingi ochilishda tiklanadi. */
export type Backup = { version: number; blocks: ContentBlock[]; sent: ContentBlock[] | null };

// Kalitda foydalanuvchi ham bor: shu brauzerdan kirgan boshqa odamga birovning matni ochilmaydi
const keyOf = (userId: string, pageId: string) => `nova:unsaved:${userId}:${pageId}`;

export function writeBackup({
  userId,
  pageId,
  version,
  blocks,
  sent,
}: Backup & { userId: string; pageId: string }): boolean {
  try {
    localStorage.setItem(keyOf(userId, pageId), JSON.stringify({ version, blocks, sent }));
    return true;
  } catch {
    return false; // joy tugagan yoki saqlash taqiqlangan
  }
}

export function removeBackup(userId: string, pageId: string) {
  try {
    localStorage.removeItem(keyOf(userId, pageId));
  } catch {
    // saqlash taqiqlangan: o'chiradigan narsa ham yo'q
  }
}

export function takeBackup(userId: string, pageId: string): Backup | null {
  try {
    const saved = localStorage.getItem(keyOf(userId, pageId));
    removeBackup(userId, pageId);
    return saved ? (JSON.parse(saved) as Backup) : null;
  } catch {
    return null;
  }
}
