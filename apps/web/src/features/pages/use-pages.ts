import type { CreatePageInput, PageDto, UpdatePageInput } from '@nova/shared';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

const listKey = (workspaceId: string) => ['pages', workspaceId];
const trashKey = (workspaceId: string) => ['trash', workspaceId];
const pageKey = (id: string) => ['page', id];

/** Workspace'dagi barcha faol sahifalar; daraxt, breadcrumb va qidiruv shu ro'yxatdan quriladi. */
export function usePages(workspaceId: string) {
  return useQuery({
    queryKey: listKey(workspaceId),
    queryFn: () => api<PageDto[]>('GET', `/workspaces/${workspaceId}/pages`),
  });
}

/** Faol sahifa ro'yxatdan olinadi; topilmasa (masalan trash'da) alohida so'raladi. */
export function usePage(workspaceId: string, id: string) {
  const list = usePages(workspaceId);
  const active = list.data?.find((p) => p.id === id);
  const single = useQuery({
    queryKey: pageKey(id),
    queryFn: () => api<PageDto>('GET', `/pages/${id}`),
    enabled: list.isSuccess && !active,
  });
  return {
    page: active ?? single.data,
    pages: list.data ?? [],
    error: list.error ?? (active ? null : single.error),
    refetch: () => void (list.error ? list.refetch() : single.refetch()),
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

function patchCached(client: QueryClient, page: PageDto, changes: Partial<PageDto>) {
  client.setQueryData<PageDto[]>(listKey(page.workspaceId), (list) =>
    list?.map((p) => (p.id === page.id ? { ...p, ...changes } : p)),
  );
}

export function useCreatePage(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePageInput) =>
      api<PageDto>('POST', `/workspaces/${workspaceId}/pages`, input),
    onSuccess: (page) =>
      client.setQueryData<PageDto[]>(listKey(workspaceId), (list = []) => [...list, page]),
  });
}

/** Keshni darhol yangilaydi. Bir sahifaning saqlashlari navbat bilan ketadi (scope). */
export function useUpdatePage(page: PageDto) {
  const client = useQueryClient();
  const mutation = useMutation({
    scope: { id: `page-${page.id}` },
    mutationFn: (changes: UpdatePageInput) => api<PageDto>('PATCH', `/pages/${page.id}`, changes),
    onSuccess: ({ updatedAt }) => patchCached(client, page, { updatedAt }),
    onError: () => client.invalidateQueries({ queryKey: listKey(page.workspaceId) }),
  });
  return {
    preview: (changes: UpdatePageInput) => patchCached(client, page, changes),
    save: (changes: UpdatePageInput) => {
      patchCached(client, page, changes);
      mutation.mutate(changes);
    },
  };
}

export function useToggleFavorite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (page: PageDto) =>
      api<PageDto>(page.isFavorite ? 'DELETE' : 'PUT', `/pages/${page.id}/favorite`),
    onMutate: (page) => patchCached(client, page, { isFavorite: !page.isFavorite }),
    onError: (_error, page) => patchCached(client, page, { isFavorite: page.isFavorite }),
  });
}

/** Butun daraxtga ta'sir qiladigan amallar: ro'yxatlar serverdan qayta olinadi. */
function useTreeMutation(run: (page: PageDto) => Promise<unknown>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (_result, page) =>
      Promise.all([
        client.invalidateQueries({ queryKey: listKey(page.workspaceId) }),
        client.invalidateQueries({ queryKey: trashKey(page.workspaceId) }),
        client.invalidateQueries({ queryKey: ['page'] }),
      ]),
  });
}

export const useTrashPage = () => useTreeMutation((p) => api('POST', `/pages/${p.id}/trash`));
export const useRestorePage = () => useTreeMutation((p) => api('POST', `/pages/${p.id}/restore`));
export const useDeletePage = () => useTreeMutation((p) => api('DELETE', `/pages/${p.id}`));
