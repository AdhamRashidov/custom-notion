import type { RateLimit } from '../../../shared/domain/rate-limit.js';

export type StoredFile = {
  id: string;
  pageId: string;
  name: string;
  mime: string;
  size: number;
  uploadedBy: string | null;
  /** null = hali to'liq yuklanmagan */
  completedAt: Date | null;
};

const HOUR_MS = 60 * 60_000;
const DAY_MS = 24 * HOUR_MS;
const MB = 1024 * 1024;

/** Tashlab ketilgan yuklash shuncha vaqt davom ettirilishi mumkin, keyin o'chadi. */
export const UNFINISHED_TTL_MS = DAY_MS;
/** Bitta workspace'dagi hamma fayllar. */
export const WORKSPACE_MAX_BYTES = 10 * 1024 * MB;

const message = 'You’ve uploaded a lot of files. Please try again later';
export const uploadCountLimit = (userId: string): RateLimit => ({
  message,
  quotas: [{ key: `upload:${userId}`, limit: 1_000, windowMs: HOUR_MS }],
});
/** Megabaytlarda sanaladi. */
export const uploadSizeLimit = (userId: string): RateLimit => ({
  message,
  quotas: [{ key: `upload-mb:${userId}`, limit: 5_000, windowMs: DAY_MS }],
});
export const megabytes = (bytes: number) => Math.ceil(bytes / MB);
