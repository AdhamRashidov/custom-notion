import { z } from 'zod';

export const WORKSPACE_ROLES = ['owner', 'member'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const workspaceInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a workspace name').max(80),
});
export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;

export type WorkspaceDto = { id: string; name: string; role: WorkspaceRole };
