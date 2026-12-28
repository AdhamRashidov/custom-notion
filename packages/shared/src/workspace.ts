import { z } from 'zod';
import { nameSchema } from './primitives.js';

export const workspaceNameSchema = nameSchema('Enter a workspace name');

export const WORKSPACE_ROLES = ['owner', 'member'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const workspaceInputSchema = z.object({
  name: workspaceNameSchema,
});
export type WorkspaceInput = z.infer<typeof workspaceInputSchema>;

export type WorkspaceDto = { id: string; name: string; role: WorkspaceRole };
