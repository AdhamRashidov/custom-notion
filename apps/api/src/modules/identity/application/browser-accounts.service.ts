import { Inject, Injectable } from '@nestjs/common';
import type { AccountDto } from '@nova/shared';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import { type OpenSession, SessionService, type SignedIn } from './session.service.js';

export const MAX_ACCOUNTS = 5;

/**
 * Bitta brauzerda ochilgan hisoblar. Holati faqat cookie'dagi tokenlar ro'yxati (birinchisi sukutdagi);
 * har bir amal yangi ro'yxatni qaytaradi.
 */
@Injectable()
export class BrowserAccountsService {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
  ) {}

  /** Yangi kirilgan hisob birinchi bo'ladi. Shu hisobning eski sessiyasi va ortiqchalari yopiladi. */
  async add(tokens: string[], { user, token }: SignedIn): Promise<string[]> {
    const open = await this.open(tokens);
    const others = open.filter((s) => s.user.id !== user.id);
    const kept = others.slice(0, MAX_ACCOUNTS - 1);
    await this.close(open.filter((s) => !kept.includes(s)));
    return [token, ...kept.map((s) => s.token)];
  }

  async list(tokens: string[], currentId: string): Promise<AccountDto[]> {
    const open = await this.open(tokens);
    return Promise.all(
      open.map(async ({ user: { id, name, email } }) => ({
        id,
        name,
        email,
        isCurrent: id === currentId,
        workspaces: await this.workspaces.list(id),
      })),
    );
  }

  async switchTo(tokens: string[], userId: string): Promise<string[]> {
    const open = await this.open(tokens);
    const target = open.find((s) => s.user.id === userId);
    if (!target) throw new NotFoundError('Log in to this account again');
    return [target.token, ...open.filter((s) => s !== target).map((s) => s.token)];
  }

  async remove(tokens: string[], userId: string): Promise<string[]> {
    const open = await this.open(tokens);
    await this.close(open.filter((s) => s.user.id === userId));
    return open.filter((s) => s.user.id !== userId).map((s) => s.token);
  }

  async removeAll(tokens: string[]): Promise<void> {
    await this.close(await this.open(tokens));
  }

  private async open(tokens: string[]): Promise<OpenSession[]> {
    const found = await Promise.all(tokens.map((token) => this.sessions.find(token)));
    return found.filter((session) => session !== null);
  }

  private async close(sessions: OpenSession[]): Promise<void> {
    await Promise.all(sessions.map((s) => this.sessions.revoke(s.sessionId, s.user.id)));
  }
}
