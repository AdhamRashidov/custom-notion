import type { DatabaseViewDto, PageDto } from '@nova/shared';
import { usePathname, useSearchParams } from 'next/navigation';
import { pageHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';

const VIEW_PARAM = 'v';
export const viewHref = (database: PageDto, viewId: string) =>
  `${pageHref(database)}?${VIEW_PARAM}=${viewId}`;

/** Manzildagi `?v=` ustun (havola orqali kelgan), keyin shu brauzerda oxirgi ochilgani, keyin birinchisi. */
export function useActiveView(databaseId: string, views: DatabaseViewDto[]) {
  const params = useSearchParams();
  const pathname = usePathname();
  const last = useUiStore((s) => s.lastViews[databaseId]);
  const setLastView = useUiStore((s) => s.setLastView);
  const find = (id: string | null | undefined) => views.find((view) => view.id === id);
  const view = find(params.get(VIEW_PARAM)) ?? find(last) ?? views[0]!;

  const openView = (id: string) => {
    setLastView(databaseId, id);
    // Yon oynadagi qatorda turganda manzil boshqa sahifaniki bo'ladi
    if (!pathname.endsWith(databaseId)) return;
    window.history.replaceState(null, '', `${pathname}?${VIEW_PARAM}=${id}`);
  };
  return { view, openView };
}
