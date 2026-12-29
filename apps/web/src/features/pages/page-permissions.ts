import { type AccessLevel, allows, type PageDto } from '@nova/shared';

type Accessible = Pick<PageDto, 'access' | 'trashedAt'>;

/** Trash'dagi sahifa hech kimga tahrirlanmaydi, uni faqat tiklash yoki o'chirish mumkin. */
export const can = (page: Accessible, needed: AccessLevel): boolean =>
  !page.trashedAt && allows(page.access, needed);

/** Database'ning nomi va ikonkasi uning tuzilishiga kiradi. */
export const canRename = (page: Accessible & Pick<PageDto, 'kind'>): boolean =>
  can(page, page.kind === 'database' ? 'edit' : 'content');
