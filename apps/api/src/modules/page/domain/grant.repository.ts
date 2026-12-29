import type { AccessLevel } from '@nova/shared';
import type { Grant } from './access.js';

/** Sahifaga alohida odamlarga berilgan huquqlar. */
export abstract class GrantRepository {
  abstract forPages(pageIds: string[]): Promise<Grant[]>;
  abstract forWorkspace(workspaceId: string): Promise<Grant[]>;
  /** Odamning avvalgi huquqi almashadi. */
  abstract save(grants: Grant[]): Promise<void>;
  abstract remove(pageId: string, email: string): Promise<void>;
  abstract removeEverywhere(workspaceId: string, email: string): Promise<void>;
  abstract hasAny(workspaceId: string, email: string): Promise<boolean>;
}

export const grantAll = (pageId: string, emails: string[], level: AccessLevel): Grant[] =>
  emails.map((email) => ({ pageId, email, level }));
