import type { PageDto } from '@nova/shared';

export const pageTitle = (page: Pick<PageDto, 'title'>) => page.title || 'New page';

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

/** Sahifa `rootId` ning o'zimi yoki uning ichidami (faol daraxtda ham, trash'da ham). */
export function isWithin(pages: PageDto[], page: PageDto, rootId: string): boolean {
  return (
    page.trashedRootId === rootId ||
    [page, ...ancestorsOf(pages, page)].some((p) => p.id === rootId)
  );
}
