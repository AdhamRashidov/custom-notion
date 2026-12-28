import type { PageDto } from '@nova/shared';

export const untitled = ({ kind }: Pick<PageDto, 'kind'>) =>
  kind === 'database' ? 'New database' : 'New page';
export const pageTitle = (page: Pick<PageDto, 'title' | 'kind'>) => page.title || untitled(page);

export function childrenOf(pages: PageDto[], parentId: string | null): PageDto[] {
  return pages.filter((p) => p.parentId === parentId);
}

/** Sahifa jadval qatori bo'lsa, o'sha database. */
export const databaseOf = (pages: PageDto[], page: PageDto): PageDto | undefined =>
  pages.find((p) => p.id === page.parentId && p.kind === 'database');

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
