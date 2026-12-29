import { z } from 'zod';
import type { AccessLevel, PageSection } from './access.js';
import { idSchema, textSchema } from './primitives.js';

export const PAGE_TITLE_MAX = 500;
const title = textSchema(PAGE_TITLE_MAX);
/** Bitta emoji (teri rangi, bayroq va ZWJ ketma-ketliklari bilan). */
const icon = z.string().max(64).regex(new RegExp('^\\p{RGI_Emoji}$', 'v'), 'Choose an emoji');

/** Galereyadagi muqovalar: avval bir xil ranglar, keyin gradientlar. Qiymatlari `globals.css` da. */
export const PAGE_COVERS = [
  'red',
  'yellow',
  'blue',
  'beige',
  'teal-peach',
  'pink-red',
  'red-orange',
  'sky-peach',
  'blue-red',
] as const;
export type PageCover = (typeof PAGE_COVERS)[number];
export const coverOf = (name: PageCover) => `color:${name}` as const;
/** Muqova rasm bo'lsa undefined. */
export const coverName = (cover: string): PageCover | undefined =>
  PAGE_COVERS.find((name) => coverOf(name) === cover);

/** Tashqi rasm yoki video havolasi. */
export const webUrlSchema = z.url({ protocol: /^https?$/, error: 'Enter a valid link' }).max(2000);
/** Galereyadan, havola yoki shu sahifaga yuklangan rasm (egaligini server tekshiradi). */
const cover = z.union([z.enum(PAGE_COVERS.map(coverOf)), idSchema, webUrlSchema], 'Choose a cover');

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
    icon: z.union([icon, idSchema], 'Choose an emoji or an image').nullable().optional(),
    cover: cover.nullable().optional(),
    coverPosition: z.int().min(0).max(100).optional(),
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

/** Ommaviy amal bitta tranzaksiyada bajariladi: kattasini klient bo'lib yuboradi. */
export const BULK_MAX = 100;
export const bulkIds = z.array(idSchema).min(1).max(BULK_MAX);
export const pageIdsSchema = z.object({ ids: bulkIds });
export type PageIdsInput = z.infer<typeof pageIdsSchema>;

/** Sahifa boshidagi blok: Gallery va Board kartasi uchun. */
export type PreviewBlock = { type: string; text: string; url?: string; checked?: boolean };
/** Sahifa id'si → matnining boshi. */
export type PagePreviews = Record<string, PreviewBlock[]>;

export type PageDto = {
  id: string;
  workspaceId: string;
  /** Otasi ko'ruvchiga yopiq bo'lsa ham null */
  parentId: string | null;
  kind: PageKind;
  title: string;
  /** Emoji yoki yuklangan rasm id'si */
  icon: string | null;
  /** Muqova: yuklangan fayl id'si, `color:nom` yoki havola; `coverPosition` = rasmning ko'rinadigan balandligi, % */
  cover: string | null;
  coverPosition: number;
  createdBy: string | null;
  updatedBy: string | null;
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
