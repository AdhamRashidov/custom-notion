import type { WorkspaceDto, WorkspaceInput } from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

const KEY = ['workspaces'];

export function useWorkspaces() {
  return useQuery({ queryKey: KEY, queryFn: () => api<WorkspaceDto[]>('GET', '/workspaces') });
}

export function useCreateWorkspace() {
  const client = useQueryClient();
  return useMutation({
    meta: { inlineError: true },
    mutationFn: (input: WorkspaceInput) => api<WorkspaceDto>('POST', '/workspaces', input),
    onSuccess: (created) =>
      client.setQueryData<WorkspaceDto[]>(KEY, (list) => list && [...list, created]),
  });
}
