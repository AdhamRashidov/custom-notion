import { z } from 'zod';
import type { AccessLevel, PageSection } from './access.js';
import { idSchema, textSchema } from './primitives.js';

export const PAGE_TITLE_MAX = 500;
const title = textSchema(PAGE_TITLE_MAX);
/** Bitta emoji (teri rangi, bayroq va ZWJ ketma-ketliklari bilan). */
const icon = z.string().max(64).regex(new RegExp('^\\p{RGI_Emoji}$', 'v'), 'Choose an emoji');

/** Database ham sahifa: uning bolalari jadval qatorlari bo'ladi. */
export const PAGE_KINDS = ['page', 'database'] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export const createPageSchema = z.object({
  /** null = workspace ildizi */
  parentId: idSchema.nullable().default(null),
  title: title.default(''),
  icon: icon.nullable().default(null),
  kind: z.enum(PAGE_KINDS).default('page'),
  /** Faqat ildizda: sahifani hozircha yaratuvchining o'zi ko'radi */
  isPrivate: z.boolean().default(false),
});
export type CreatePageInput = z.input<typeof createPageSchema>;
/** Sukut qiymatlari to'ldirilgan ko'rinishi */
export type CreatePageCommand = z.output<typeof createPageSchema>;

export const updatePageSchema = z
  .object({
    title: title.optional(),
    icon: icon.nullable().optional(),
    /** Bo'sh sahifa database'ga aylanadi, orqaga qaytmaydi */
    kind: z.literal('database').optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to update');
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export const movePageSchema = z.object({
  parentId: idSchema.nullable(),
  /** Qaysi qo'shni sahifadan keyin turishi; null = ro'yxat boshi */
  afterId: idSchema.nullable(),
});
export type MovePageInput = z.infer<typeof movePageSchema>;

export type PageDto = {
  id: string;
  workspaceId: string;
  /** Otasi ko'ruvchiga yopiq bo'lsa ham null */
  parentId: string | null;
  kind: PageKind;
  title: string;
  icon: string | null;
  /** Fractional index: qo'shnilar shu qator bo'yicha (bayt tartibida) saralanadi */
  position: string;
  trashedAt: string | null;
  /** Qaysi sahifa bilan birga trash'ga tushgan; faqat o'sha sahifa tiklanadi yoki o'chiriladi */
  trashedRootId: string | null;
  /** So'rovchining shu sahifadagi huquqi */
  access: AccessLevel;
  section: PageSection;
  /** Havolasi bor hamma o'qiy oladi */
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
};
