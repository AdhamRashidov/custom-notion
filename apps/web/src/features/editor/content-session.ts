import type { ContentBlock, PageContentDto, PageContentSavedDto } from '@nova/shared';
import { hashKey } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api-client';
import { type Backup, removeBackup, takeBackup, writeBackup } from './content-backup';

/**
 * Ochilgan sahifaning kontenti. Muharrir yopilsa ham saqlash tugaguncha yashaydi. Har bir muharrir faqat
 * o'zi ochilgan sessiyaga yozadi: kontent qayta yuklansa eskisi yangisining ustidan yozib yubormaydi.
 */
export type ContentSession = {
  readonly pageId: string;
  readonly userId: string;
  version: number;
  blocks: ContentBlock[];
  /** `blocks` ning hammasi serverga yetib bormagan */
  dirty: boolean;
  saving: boolean;
  /** Oxirgi yuborilgan bloklar: javob kelmagan bo'lsa ham server ularni yozgan bo'lishi mumkin */
  sent: ContentBlock[] | null;
};

const sessions = new Map<string, ContentSession>();

const contentPath = (pageId: string) => `/pages/${pageId}/content`;
export const fetchContent = (pageId: string) => api<PageContentDto>('GET', contentPath(pageId));
const putContent = (pageId: string, blocks: ContentBlock[], version: number) =>
  api<PageContentSavedDto>('PUT', contentPath(pageId), { blocks, version });

const sameBlocks = (a: ContentBlock[], b: ContentBlock[] | null) =>
  b !== null && hashKey(a) === hashKey(b);
/** Serverdagi yangi versiya boshqa joydan emas, o'zimizning javobi yo'qolgan saqlashdan. */
const isOwnSave = (server: PageContentDto, version: number, sent: ContentBlock[] | null) =>
  server.version === version + 1 && sameBlocks(server.blocks, sent);

export const isConflict = (error: unknown) =>
  error instanceof ApiError && error.code === 'CONFLICT';

function start(pageId: string, userId: string, server: PageContentDto, backup: Backup | null) {
  const session: ContentSession = {
    pageId,
    userId,
    version: server.version,
    blocks: server.blocks,
    dirty: false,
    saving: false,
    sent: null,
  };
  if (backup && !sameBlocks(server.blocks, backup.blocks)) {
    session.blocks = backup.blocks;
    session.dirty = true;
    // Boshqa joyda o'zgargan bo'lsa eski versiya qoladi: saqlash konflikt berib, tanlov so'raydi
    if (!isOwnSave(server, backup.version, backup.sent)) session.version = backup.version;
  }
  sessions.set(pageId, session);
  return session;
}

/** Saqlanmagan tahriri bor sahifa xotiradan ochiladi, qolgani serverdan. */
export async function openSession(pageId: string, userId: string): Promise<ContentSession> {
  const live = sessions.get(pageId);
  if (live?.dirty) return live;
  const server = await fetchContent(pageId);
  return start(pageId, userId, server, takeBackup(userId, pageId));
}

/** Mahalliy tahrirdan voz kechib, serverdagisini ochadi. Yuklab bo'lmasa joriy sessiya qoladi. */
export async function reopenSession({ pageId, userId }: ContentSession): Promise<ContentSession> {
  const server = await fetchContent(pageId);
  removeBackup(userId, pageId);
  return start(pageId, userId, server, null);
}

/** Keyingi saqlash serverdagi versiyaning ustidan yozadi. */
export async function adoptServerVersion(session: ContentSession) {
  session.version = (await fetchContent(session.pageId)).version;
}

export function editSession(session: ContentSession, blocks: ContentBlock[]) {
  session.blocks = blocks;
  session.dirty = true;
}

function settle(session: ContentSession, blocks: ContentBlock[], version: number) {
  session.version = Math.max(session.version, version);
  // Saqlash ketayotganda yozilgan yangiroq tahrir o'z navbatini kutadi
  if (session.blocks !== blocks) return;
  session.dirty = false;
  removeBackup(session.userId, session.pageId);
}

export async function saveSession(session: ContentSession): Promise<void> {
  if (!session.dirty || sessions.get(session.pageId) !== session) return;
  const { blocks, sent: previous } = session;
  session.saving = true;
  session.sent = blocks;
  try {
    const save = () => putContent(session.pageId, blocks, session.version);
    const { version } = await save().catch(async (error: unknown) => {
      if (!isConflict(error)) throw error;
      const server = await fetchContent(session.pageId);
      if (!isOwnSave(server, session.version, previous)) throw error;
      session.version = server.version;
      return save();
    });
    settle(session, blocks, version);
  } finally {
    session.saving = false;
  }
}

/** Saqlanmagan hamma narsani brauzerga yozadi. Joy yetmasa `false`. */
export function backupSessions(): boolean {
  return [...sessions.values()]
    .filter((session) => session.dirty)
    .map(writeBackup)
    .every(Boolean);
}

/** Sahifa yopilayotganda navbat kutilmaydi: ketayotgan so'rovdan keyingi versiya bilan yuboriladi. */
export function sendSessions() {
  for (const session of sessions.values()) {
    if (!session.dirty) continue;
    const { pageId, blocks, version, saving } = session;
    if (saving && session.sent === blocks) continue;
    putContent(pageId, blocks, version + (saving ? 1 : 0)).then(
      (saved) => settle(session, blocks, saved.version),
      () => {}, // zaxira nusxa keyingi ochilishda tiklanadi
    );
  }
}
