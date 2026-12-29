import { BULK_MAX, type CreatePageInput, type PageDto, type UpdatePageInput } from '@nova/shared';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from 'sonner';
import { api, isDenied } from '@/lib/api-client';
import { pageHref, workspaceHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';
import { editDraft, settleDraft, useDrafts, withDraft } from './page-drafts';
import { accessChangeFor, type MoveTarget } from './move-targets';
import { isWithin, pageTitle } from './page-tree';

const listKey = (workspaceId: string) => ['pages', workspaceId];
const trashKey = (workspaceId: string) => ['trash', workspaceId];
const pageKey = (id: string) => ['page', id];

const patchPage = (id: string, changes: UpdatePageInput) =>
  api<PageDto>('PATCH', `/pages/${id}`, changes);

/** Workspace'dagi barcha faol sahifalar; daraxt, breadcrumb va qidiruv shu ro'yxatdan quriladi. */
export function usePages(workspaceId: string) {
  const drafts = useDrafts();
  return useQuery({
    queryKey: listKey(workspaceId),
    queryFn: () => api<PageDto[]>('GET', `/workspaces/${workspaceId}/pages`),
    select: (pages) => pages.map((p) => withDraft(p, drafts)),
    refetchOnWindowFocus: 'always', // huquqni boshqa odam o'zgartirgan bo'lishi mumkin
  });
}

/** Faol sahifa ro'yxatdan olinadi; topilmasa (masalan trash'da) alohida so'raladi. */
export function usePage(workspaceId: string, id: string) {
  const drafts = useDrafts();
  const list = usePages(workspaceId);
  const active = list.data?.find((p) => p.id === id);
  const single = useQuery({
    queryKey: pageKey(id),
    queryFn: () => api<PageDto>('GET', `/pages/${id}`),
    select: (page) => withDraft(page, drafts),
    enabled: !list.isPending && !active,
  });
  return {
    page: active ?? single.data,
    pages: list.data ?? [],
    error: single.error ?? list.error,
    refetch: () => {
      void list.refetch();
      void single.refetch();
    },
  };
}

export function useTrash(workspaceId: string, enabled: boolean) {
  return useQuery({
    queryKey: trashKey(workspaceId),
    queryFn: () => api<PageDto[]>('GET', `/workspaces/${workspaceId}/trash`),
    enabled,
    staleTime: 0,
  });
}

/** Yo'ldagi so'rovlar bekor qilinadi, aks holda ularning eski javobi o'zgarishni bosib ketadi. */
export async function patchCachedPage(
  client: QueryClient,
  page: PageDto,
  changes: Partial<PageDto>,
) {
  const patch = (p: PageDto) => (p.id === page.id ? { ...p, ...changes } : p);
  await Promise.all([
    client.cancelQueries({ queryKey: listKey(page.workspaceId) }),
    client.cancelQueries({ queryKey: pageKey(page.id) }),
  ]);
  client.setQueryData<PageDto[]>(listKey(page.workspaceId), (list) => list?.map(patch));
  client.setQueryData<PageDto>(pageKey(page.id), (cached) => cached && patch(cached));
}

type Save = Pick<PageDto, 'updatedAt' | 'updatedBy'>;

/**
 * Matn qachon va kim tomonidan yozilgani. Ketayotgan so'rovlarga tegmaydi: ular bilan kelgan boshqa
 * o'zgarish yo'qolmasin.
 */
export function setCachedSave(client: QueryClient, page: PageDto, save: Save) {
  const updatedBy = save.updatedBy ?? page.updatedBy;
  const patch = (p: PageDto) =>
    p.id === page.id ? { ...p, updatedAt: save.updatedAt, updatedBy } : p;
  // "Last edited by" ustunida yangi odamning ismi hali noma'lum bo'lishi mumkin
  if (page.parentId && updatedBy !== page.updatedBy) {
    void client.invalidateQueries({ queryKey: ['database', page.parentId] });
  }
  client.setQueryData<PageDto[]>(listKey(page.workspaceId), (list) => list?.map(patch));
  client.setQueryData<PageDto>(pageKey(page.id), (cached) => cached && patch(cached));
}

export const refreshPage = (client: QueryClient, page: PageDto) =>
  Promise.all([
    client.invalidateQueries({ queryKey: listKey(page.workspaceId) }),
    client.invalidateQueries({ queryKey: pageKey(page.id) }),
  ]);

/** Yaratilgan sahifa ro'yxat qayta olinishini kutmasdan ko'rinadi. */
export async function addCachedPage(
  client: QueryClient,
  page: PageDto,
  where: 'start' | 'end' = 'end',
) {
  const queryKey = listKey(page.workspaceId);
  await client.cancelQueries({ queryKey });
  client.setQueryData<PageDto[]>(
    queryKey,
    (list) => list && (where === 'start' ? [page, ...list] : [...list, page]),
  );
  void client.invalidateQueries({ queryKey });
}

/** Jadval faqat server uni yaratgach ochiladi: ungacha uning ma'lumoti yo'q. */
export function useTurnIntoDatabase(page: PageDto) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => patchPage(page.id, { kind: 'database' }),
    onSuccess: ({ kind, updatedAt }) => patchCachedPage(client, page, { kind, updatedAt }),
  });
}

/** Qo'shnilari orasidagi o'rnini almashtiradi; `afterId: null` = ro'yxat boshi. */
export function useReorderPage(workspaceId: string) {
  const client = useQueryClient();
  const queryKey = listKey(workspaceId);
  return useMutation({
    mutationFn: ({ page, afterId }: { page: PageDto; afterId: string | null }) =>
      api<PageDto>('POST', `/pages/${page.id}/move`, { parentId: page.parentId, afterId }),
    onMutate: async ({ page, afterId }) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<PageDto[]>(queryKey, (list) => {
        const others = list?.filter((p) => p.id !== page.id);
        const index = others && afterId ? others.findIndex((p) => p.id === afterId) + 1 : 0;
        return others?.toSpliced(index, 0, page);
      });
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
}

/** Sahifa yaratadi va uni ochadi. */
export function useCreatePage(workspaceId: string) {
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (input: CreatePageInput) =>
      api<PageDto>('POST', `/workspaces/${workspaceId}/pages`, input),
    onSuccess: async (page) => {
      await addCachedPage(client, page);
      router.push(pageHref(page));
    },
  });
}

/**
 * `edit` faqat ekranda ko'rsatadi, `save` saqlanmagan hamma narsani yuboradi. Saqlanmasa matn
 * yo'qolmaydi. Bir sahifaning saqlashlari navbat bilan ketadi (scope).
 */
export function useUpdatePage(page: PageDto) {
  const client = useQueryClient();
  const toastId = `save-${page.id}`;
  const edit = (changes: UpdatePageInput) => editDraft(page.id, changes);
  const save = () => {
    const draft = useDrafts.getState()[page.id];
    if (draft) mutate(draft);
  };
  const { mutate } = useMutation({
    meta: { inlineError: true },
    scope: { id: `page-${page.id}` },
    mutationFn: (draft: UpdatePageInput) => patchPage(page.id, draft),
    onSuccess: async ({ title, icon, cover, coverPosition, updatedAt }, draft) => {
      await patchCachedPage(client, page, { title, icon, cover, coverPosition, updatedAt });
      settleDraft(page.id, draft);
      toast.dismiss(toastId);
    },
    onError: (error, draft) => {
      // Shu orada huquq olingan yoki sahifa Trash'ga tushgan: qayta urinish foydasiz, server qiymati qoladi
      if (isDenied(error)) return settleDraft(page.id, draft);
      toast.error(error.message, {
        id: toastId,
        duration: Infinity,
        action: { label: 'Retry', onClick: save },
      });
    },
    onSettled: () => void refreshPage(client, page),
  });
  return { edit, save };
}

/** Sahifa yopilayotganda navbat kutilmaydi: saqlanmagan tahrirlar to'g'ridan-to'g'ri yuboriladi. */
export function useSaveOnExit() {
  useEffect(() => {
    const saveAll = () => {
      for (const [id, draft] of Object.entries(useDrafts.getState())) {
        patchPage(id, draft).catch(() => {}); // natijani ko'rsatadigan sahifa endi yo'q
      }
    };
    window.addEventListener('pagehide', saveAll);
    return () => window.removeEventListener('pagehide', saveAll);
  }, []);
}

/**
 * Butun daraxtga ta'sir qiladigan amallar: ro'yxatlar serverdan qayta olinadi. `onDone` hook
 * darajasida, chunki amalni boshlagan komponent javob kelguncha yo'qolishi mumkin.
 */
function useTreeMutation(
  run: (page: PageDto) => Promise<unknown>,
  onDone?: (page: PageDto) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (_result, page) => {
      onDone?.(page);
      return Promise.all([
        client.invalidateQueries({ queryKey: listKey(page.workspaceId) }),
        client.invalidateQueries({ queryKey: trashKey(page.workspaceId) }),
        client.invalidateQueries({ queryKey: ['page'] }),
      ]);
    },
  });
}

/** Nusxa asl sahifaning yonida paydo bo'ladi; ochiq sahifa ochiqligicha qoladi. */
export function useDuplicatePage() {
  const client = useQueryClient();
  const router = useRouter();
  return useMutation({
    scope: { id: 'duplicate-page' }, // ketma-ket bosilsa nomlari ham ketma-ket bo'lsin
    mutationFn: async (page: PageDto) => {
      const id = `duplicate-${page.id}`;
      toast.loading('Duplicating…', { id });
      try {
        return await api<PageDto>('POST', `/pages/${page.id}/duplicate`);
      } finally {
        toast.dismiss(id);
      }
    },
    onSuccess: async (copy) => {
      await Promise.all(
        [listKey(copy.workspaceId), ['database']].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
      toast(`Duplicated as “${pageTitle(copy)}”`, {
        action: { label: 'Open', onClick: () => router.push(pageHref(copy)) },
      });
    },
  });
}

async function movePage(page: PageDto, target: MoveTarget): Promise<void> {
  const parentId = target.kind === 'page' ? target.page.id : null;
  const moved =
    page.parentId === parentId
      ? page
      : await api<PageDto>('POST', `/pages/${page.id}/move`, { parentId, afterId: null });
  if (target.kind === 'page') return;
  const change = accessChangeFor(target.section, moved);
  if (change) await api('PATCH', `/pages/${page.id}/share`, change);
}

/** Sahifani boshqa joyga ko'chiradi; ochiq sahifa ochiqligicha qoladi. */
export function useMovePage(page: PageDto) {
  const client = useQueryClient();
  const setExpanded = useUiStore((s) => s.setExpanded);
  return useMutation({
    mutationFn: (target: MoveTarget) => movePage(page, target),
    onSuccess: (_moved, target) => {
      if (target.kind === 'page') setExpanded(target.page.id, true);
      toast(`Moved to ${target.kind === 'page' ? pageTitle(target.page) : target.label}`);
    },
    // Ikki qadamli ko'chirishning birinchisi bajarilgan bo'lishi mumkin: xatoda ham yangilanadi
    onSettled: () =>
      Promise.all(
        [listKey(page.workspaceId), ['page'], ['share'], ['database']].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

/** Ochiq sahifa olib tashlangan daraxt ichida bo'lsa, workspace boshiga o'tadi. */
function useLeaveRemoved() {
  const client = useQueryClient();
  const router = useRouter();
  const { pageId } = useParams<{ pageId?: string }>();
  return ({ id, workspaceId }: PageDto) => {
    const pages = client.getQueryData<PageDto[]>(listKey(workspaceId)) ?? [];
    const open =
      pages.find((p) => p.id === pageId) ?? client.getQueryData<PageDto>(pageKey(pageId ?? ''));
    if (open && isWithin(pages, open, id)) router.push(workspaceHref(workspaceId));
  };
}

export const useRestorePage = () => useTreeMutation((p) => api('POST', `/pages/${p.id}/restore`));

export function useDeletePage() {
  const leaveRemoved = useLeaveRemoved();
  return useTreeMutation((p) => api('DELETE', `/pages/${p.id}`), leaveRemoved);
}

export function useTrashPage() {
  const client = useQueryClient();
  const leaveRemoved = useLeaveRemoved();
  const restore = useRestorePage();
  return useTreeMutation(
    (p) => api('POST', `/pages/${p.id}/trash`),
    (page) => {
      leaveRemoved(page);
      // Workspace boshi hozirgina o'chirilgan sahifani qayta ochib yubormasin
      client.setQueryData<PageDto[]>(listKey(page.workspaceId), (list) =>
        list?.filter((p) => p.id !== page.id),
      );
      toast('Moved to Trash', { action: { label: 'Undo', onClick: () => restore.mutate(page) } });
    },
  );
}

/** Server bitta so'rovda qabul qiladigan bo'laklar. */
export const inBulks = (pages: PageDto[]): string[][] =>
  Array.from({ length: Math.ceil(pages.length / BULK_MAX) }, (_, index) =>
    pages.slice(index * BULK_MAX, (index + 1) * BULK_MAX).map(({ id }) => id),
  );

type TreeAction = { pages: PageDto[]; action: 'trash' | 'restore' };

/** Bir nechta sahifani birdan o'chiradi: bir bo'lakning xatosi qolganlarini to'xtatmaydi. */
export function useTrashPages() {
  const client = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async ({ pages, action }: TreeAction) => {
      const done: PageDto[] = [];
      for (const ids of inBulks(pages)) {
        await api('POST', `/pages/${action}`, { ids }).then(
          () => done.push(...pages.filter(({ id }) => ids.includes(id))),
          () => {},
        );
      }
      return done;
    },
    onMutate: async ({ pages, action }) => {
      const queryKey = listKey(pages[0]!.workspaceId);
      await client.cancelQueries({ queryKey });
      if (action === 'restore') return;
      const removed = new Set(pages.map(({ id }) => id));
      client.setQueryData<PageDto[]>(queryKey, (list) => list?.filter((p) => !removed.has(p.id)));
    },
    onSuccess: (done, { pages, action }) => {
      const failed = pages.length - done.length;
      if (failed > 0) toast.error(`Couldn’t ${action} ${failed} of ${pages.length} pages`);
      if (action === 'restore' || done.length === 0) return;
      toast(`Moved ${done.length} ${done.length === 1 ? 'page' : 'pages'} to Trash`, {
        action: { label: 'Undo', onClick: () => mutate({ pages: done, action: 'restore' }) },
      });
    },
    onSettled: (_done, _error, { pages }) =>
      Promise.all(
        [listKey, trashKey].map((key) =>
          client.invalidateQueries({ queryKey: key(pages[0]!.workspaceId) }),
        ),
      ),
  });
  return (pages: PageDto[]) => pages.length > 0 && mutate({ pages, action: 'trash' });
}
