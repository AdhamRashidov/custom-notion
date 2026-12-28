import { z } from 'zod';

const title = z.string().max(500);
const icon = z.string().min(1).max(32);

export const createPageSchema = z.object({
  /** null = workspace ildizi */
  parentId: z.uuid().nullable().default(null),
  title: title.default(''),
  icon: icon.nullable().default(null),
});
export type CreatePageInput = z.input<typeof createPageSchema>;

export const updatePageSchema = z
  .object({ title: title.optional(), icon: icon.nullable().optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to update');
export type UpdatePageInput = z.infer<typeof updatePageSchema>;

export const movePageSchema = z.object({
  parentId: z.uuid().nullable(),
  /** Qaysi qo'shni sahifadan keyin turishi; null = ro'yxat boshi */
  afterId: z.uuid().nullable(),
});
export type MovePageInput = z.infer<typeof movePageSchema>;

export type PageDto = {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  /** Fractional index: qo'shnilar shu qator bo'yicha (bayt tartibida) saralanadi */
  position: string;
  isFavorite: boolean;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
