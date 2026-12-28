import type { PageDto } from '@nova/shared';

export const pageTitle = (page: Pick<PageDto, 'title'>) => page.title || 'New page';
export const pageHref = (page: Pick<PageDto, 'id' | 'workspaceId'>) =>
  `/w/${page.workspaceId}/p/${page.id}`;

export function childrenOf(pages: PageDto[], parentId: string | null): PageDto[] {
  return pages.filter((p) => p.parentId === parentId);
}

/** Ildizdan otagacha bo'lgan yo'l (sahifaning o'zi kirmaydi). */
export function ancestorsOf(pages: PageDto[], page: PageDto): PageDto[] {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const path: PageDto[] = [];
  let current = page.parentId ? byId.get(page.parentId) : undefined;
  while (current) {
    path.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}
