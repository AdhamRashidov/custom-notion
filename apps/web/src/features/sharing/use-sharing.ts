import type {
  GeneralAccessInput,
  PageDto,
  PersonAccessInput,
  ShareDto,
  SharePageInput,
  SharePageResultDto,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { refreshPage } from '@/features/pages/use-pages';
import { api } from '@/lib/api-client';

const shareKey = (pageId: string) => ['share', pageId];
const sharePath = (pageId: string) => `/pages/${pageId}/share`;

export function useShare(page: PageDto) {
  return useQuery({
    queryKey: shareKey(page.id),
    queryFn: () => api<ShareDto>('GET', sharePath(page.id)),
    staleTime: 0,
  });
}

/** Huquq o'zgarsa sahifaning sidebar'dagi bo'limi va ichki sahifalari ham o'zgaradi. */
function useShareMutation<Input, Result>(
  page: PageDto,
  mutationFn: (input: Input) => Promise<Result>,
  shareOf: (result: Result) => ShareDto,
  inlineError = false,
) {
  const client = useQueryClient();
  return useMutation({
    meta: { inlineError },
    scope: { id: `share-${page.id}` },
    mutationFn,
    onSuccess: (result) => client.setQueryData(shareKey(page.id), shareOf(result)),
    onSettled: () => refreshPage(client, page),
  });
}

const itself = (share: ShareDto) => share;

export const useInviteToPage = (page: PageDto) =>
  useShareMutation(
    page,
    (input: SharePageInput) => api<SharePageResultDto>('POST', sharePath(page.id), input),
    ({ share }) => share,
    true,
  );

export const useGeneralAccess = (page: PageDto) =>
  useShareMutation(
    page,
    (input: GeneralAccessInput) => api<ShareDto>('PATCH', sharePath(page.id), input),
    itself,
  );

export const usePersonAccess = (page: PageDto) =>
  useShareMutation(
    page,
    (input: PersonAccessInput) => api<ShareDto>('PUT', `${sharePath(page.id)}/people`, input),
    itself,
  );
