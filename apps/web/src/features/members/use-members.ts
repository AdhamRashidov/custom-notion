import type {
  InviteInput,
  InviteLinkDto,
  InvitePreviewDto,
  InviteResultDto,
  MembersDto,
  WorkspaceDto,
  WorkspaceRole,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WORKSPACES } from '@/features/workspaces/use-workspaces';
import { api } from '@/lib/api-client';
import { reloadAt } from '@/lib/reload-at';

const membersKey = (workspaceId: string) => ['members', workspaceId];

export function useMembers(workspaceId: string) {
  return useQuery({
    queryKey: membersKey(workspaceId),
    queryFn: () => api<MembersDto>('GET', `/workspaces/${workspaceId}/members`),
    staleTime: 0,
  });
}

/** A'zolar o'zgarsa menyudagi soni va roli ham yangilanadi. */
function useMembersMutation<Input, Result>(
  workspaceId: string,
  mutationFn: (input: Input, path: string) => Promise<Result>,
  inlineError = false,
) {
  const client = useQueryClient();
  return useMutation({
    meta: { inlineError },
    mutationFn: (input: Input) => mutationFn(input, `/workspaces/${workspaceId}`),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: membersKey(workspaceId) }),
        client.invalidateQueries({ queryKey: WORKSPACES }),
      ]),
  });
}

export const useInvite = (workspaceId: string) =>
  useMembersMutation(
    workspaceId,
    (input: InviteInput, path) => api<InviteResultDto>('POST', `${path}/invites`, input),
    true,
  );

export const useCancelInvite = (workspaceId: string) =>
  useMembersMutation(workspaceId, (id: string, path) =>
    api<null>('DELETE', `${path}/invites/${id}`),
  );

export const useSetInviteLink = (workspaceId: string) =>
  useMembersMutation(workspaceId, (enabled: boolean, path) =>
    api<InviteLinkDto>('PUT', `${path}/invite-link`, { enabled }),
  );

export const useChangeRole = (workspaceId: string) =>
  useMembersMutation(
    workspaceId,
    ({ memberId, role }: { memberId: string; role: WorkspaceRole }, path) =>
      api<null>('PATCH', `${path}/members/${memberId}`, { role }),
  );

export const useRemoveMember = (workspaceId: string) =>
  useMembersMutation(workspaceId, (memberId: string, path) =>
    api<null>('DELETE', `${path}/members/${memberId}`),
  );

/** `onSuccess` hook'ning o'zida: ro'yxat yangilanganda oyna yopilib ketsa ham o'tish bajariladi. */
export function useLeaveWorkspace(workspaceId: string) {
  return useMutation({
    mutationFn: (memberId: string) =>
      api<null>('DELETE', `/workspaces/${workspaceId}/members/${memberId}`),
    onSuccess: () => reloadAt('/'),
  });
}

export function useInvitePreview(token: string) {
  return useQuery({
    queryKey: ['invite', token],
    queryFn: () => api<InvitePreviewDto>('GET', `/invites/${encodeURIComponent(token)}`),
  });
}

export function useJoinWorkspace(token: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<WorkspaceDto>('POST', `/invites/${encodeURIComponent(token)}`),
    onSuccess: () => client.invalidateQueries({ queryKey: WORKSPACES }),
  });
}
