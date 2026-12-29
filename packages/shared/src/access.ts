import { z } from 'zod';
import { emailAddressSchema } from './primitives.js';

/** Pastdan yuqoriga: har bir daraja oldingilarining hammasini ham qila oladi. */
export const ACCESS_LEVELS = ['view', 'content', 'edit', 'full'] as const;
export type AccessLevel = (typeof ACCESS_LEVELS)[number];

export const allows = (level: AccessLevel, needed: AccessLevel): boolean =>
  ACCESS_LEVELS.indexOf(level) >= ACCESS_LEVELS.indexOf(needed);

/** `none`: faqat taklif qilinganlar ko'radi. */
export const WORKSPACE_ACCESS = ['none', ...ACCESS_LEVELS] as const;
export type WorkspaceAccess = (typeof WORKSPACE_ACCESS)[number];

/** Sahifa sidebar'ning qaysi bo'limida turadi. */
export type PageSection = 'workspace' | 'shared' | 'private';

const level = z.enum(ACCESS_LEVELS);

export const sharePageSchema = z.object({
  emails: z
    .array(emailAddressSchema)
    .min(1, 'Enter an email address')
    .max(20, 'Share with at most 20 people at a time'),
  level,
});
export type SharePageInput = z.infer<typeof sharePageSchema>;

export const generalAccessSchema = z
  .object({
    /** null = ota sahifadagidek */
    workspace: z.enum(WORKSPACE_ACCESS).nullable().optional(),
    web: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to update');
export type GeneralAccessInput = z.infer<typeof generalAccessSchema>;

/** `level: null` = ruxsatni olib tashlash. */
export const personAccessSchema = z.object({ email: emailAddressSchema, level: level.nullable() });
export type PersonAccessInput = z.infer<typeof personAccessSchema>;

/** Ruxsat meros bo'lib kelgan sahifa; ko'ruvchi uni ocholmasa nomi berilmaydi. */
export type AccessSource = { id: string; title: string | null };

export type SharedPersonDto = {
  email: string;
  name: string | null;
  role: 'owner' | 'member' | 'guest' | 'pending';
  level: AccessLevel;
  /** null = shu sahifaning o'zida berilgan */
  source: AccessSource | null;
};

export type ShareDto = {
  workspace: { access: WorkspaceAccess; source: AccessSource | null };
  web: { enabled: boolean; source: AccessSource | null };
  /** Ichki sahifa otasidan boshqacha sozlangan: qaytarish mumkin */
  isOverridden: boolean;
  people: SharedPersonDto[];
};
export type SharePageResultDto = { share: ShareDto; emailed: boolean };
