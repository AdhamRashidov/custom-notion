import { z } from 'zod';

/** Har bir ichma-ich blok 2 daraja oladi (blok va `children`): 100 dan ortiq qavat sig'adi. */
const MAX_JSON_DEPTH = 250;
const MAX_BLOCKS = 10_000;
/** Bazadagi int4 ustuniga keyingi versiya ham sig'ishi kerak. */
const MAX_VERSION = 2 ** 31 - 2;

const isTooDeep = (value: unknown, left = MAX_JSON_DEPTH): boolean =>
  value !== null &&
  typeof value === 'object' &&
  (left === 0 || Object.values(value).some((item) => isTooDeep(item, left - 1)));

export type ContentBlock = { id: string; type: string; [key: string]: unknown };

/** Bloklarning ichki tuzilishini muharrir belgilaydi; server faqat umumiy shaklni tekshiradi. */
const blocksSchema: z.ZodType<ContentBlock[]> = z
  .array(z.looseObject({ id: z.string().min(1), type: z.string().min(1) }))
  .max(MAX_BLOCKS, 'This page has too many blocks')
  .refine((blocks) => !isTooDeep(blocks), 'Blocks are nested too deeply');

export const savePageContentSchema = z.object({
  blocks: blocksSchema,
  /** Tahrir qaysi versiya ustida qilingan; boshqa joyda o'zgargan bo'lsa saqlash rad etiladi */
  version: z.int().min(0).max(MAX_VERSION),
});
export type SavePageContentInput = z.output<typeof savePageContentSchema>;

/** Hali yozilmagan sahifa: bo'sh ro'yxat va 0-versiya. */
export type PageContentDto = { blocks: ContentBlock[]; version: number };
export type PageContentSavedDto = { version: number };
