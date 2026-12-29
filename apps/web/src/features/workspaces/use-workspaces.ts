import type { MemberRole, WorkspaceDto, WorkspaceInput } from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export const WORKSPACES = ['workspaces'];

export function useWorkspaces(enabled = true) {
  return useQuery({
    queryKey: WORKSPACES,
    queryFn: () => api<WorkspaceDto[]>('GET', '/workspaces'),
    enabled,
    refetchOnWindowFocus: 'always', // rolni ham
  });
}

/** Ro'yxat kelguncha undefined. */
export function useWorkspaceRole(workspaceId: string, enabled = true): MemberRole | undefined {
  return useWorkspaces(enabled).data?.find((w) => w.id === workspaceId)?.role;
}

export function useCreateWorkspace() {
  const client = useQueryClient();
  return useMutation({
    meta: { inlineError: true },
    mutationFn: (input: WorkspaceInput) => api<WorkspaceDto>('POST', '/workspaces', input),
    onSuccess: (created) =>
      client.setQueryData<WorkspaceDto[]>(WORKSPACES, (list) => list && [...list, created]),
  });
}

export function useRenameWorkspace(id: string) {
  const client = useQueryClient();
  return useMutation({
    meta: { inlineError: true },
    mutationFn: (input: WorkspaceInput) => api<WorkspaceDto>('PATCH', `/workspaces/${id}`, input),
    onSuccess: (renamed) =>
      client.setQueryData<WorkspaceDto[]>(WORKSPACES, (list) =>
        list?.map((w) => (w.id === id ? renamed : w)),
      ),
  });
}
