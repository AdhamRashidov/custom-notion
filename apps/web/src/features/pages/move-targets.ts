import type { GeneralAccessInput, PageDto } from '@nova/shared';
import { can } from './page-permissions';
import { isWithin } from './page-tree';

export type RootSection = 'workspace' | 'private';
export type MoveTarget =
  { kind: 'page'; page: PageDto } | { kind: 'root'; section: RootSection; label: string };

/** Sahifa turgan joyi, o'zi va o'z ichi taklif qilinmaydi. */
export const pageTargets = (pages: PageDto[], page: PageDto): PageDto[] =>
  pages.filter(
    (other) =>
      other.id !== page.parentId && can(other, 'content') && !isWithin(pages, other, page.id),
  );

/** Ulashilgan sahifa ham Private'ga ko'chadi: undagi odamlar qoladi, workspace'ga esa yopiladi. */
export const rootTargets = ({ parentId, section }: PageDto): RootSection[] =>
  (['workspace', 'private'] as const).filter(
    (target) => parentId !== null || (target === 'workspace') !== (section === 'workspace'),
  );

/** Ildizga chiqqan sahifa huquqlarini saqlaydi; bo'limga mos kelmasa, ular ham o'zgartiriladi. */
export function accessChangeFor(section: RootSection, moved: PageDto): GeneralAccessInput | null {
  const isOpen = moved.section === 'workspace';
  if (section === 'workspace') return isOpen ? null : { workspace: 'full' };
  return isOpen || moved.isPublic ? { workspace: 'none', web: false } : null;
}
