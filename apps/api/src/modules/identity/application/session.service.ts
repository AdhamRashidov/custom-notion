import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto, UserDto } from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { MemberService } from '../../workspace/application/member.service.js';
import { SessionRepository } from '../domain/ports.js';
import { hashSecret } from '../domain/secret.js';
import { openSession, SESSION_TTL_MS, shouldTouch, type SignInMethod } from '../domain/session.js';
import type { User } from '../domain/user.js';
import { toUserDto } from './user.dto.js';

export { SESSION_TTL_MS };
export type SignedIn = { user: UserDto; token: string };
export type OpenSession = SignedIn & { sessionId: string };

@Injectable()
export class SessionService {
  constructor(
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
    @Inject(MemberService) private readonly members: MemberService,
    @Inject(Changes) private readonly changes: Changes,
  ) {}

  async open(user: User, method: SignInMethod, userAgent: string | null): Promise<SignedIn> {
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashSecret(token);
    const session = openSession({ userId: user.id, tokenHash, method, userAgent });
    await this.sessions.add(session);
    await this.members.acceptInvites(user.email);
    return { user: toUserDto(user), token };
  }

  /**
   * Birinchi amaldagi sessiya. `userId` berilsa aynan o'sha hisobniki: boshqa oynada hisob almashsa ham
   * bu oyna o'z hisobida qoladi.
   */
  async authenticate(tokens: string[], userId?: string): Promise<OpenSession | null> {
    for (const token of tokens) {
      const found = await this.sessions.find(hashSecret(token));
      if (!found || (userId && found.user.id !== userId)) continue;
      if (shouldTouch(found.session)) await this.sessions.touch(found.session.id);
      return { user: toUserDto(found.user), sessionId: found.session.id, token };
    }
    return null;
  }

  async find(token: string): Promise<OpenSession | null> {
    const found = await this.sessions.find(hashSecret(token));
    return found && { user: toUserDto(found.user), sessionId: found.session.id, token };
  }

  async list(userId: string, currentId: string): Promise<SessionDto[]> {
    const sessions = await this.sessions.listActive(userId);
    return sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      lastActiveAt: s.lastActiveAt.toISOString(),
      isCurrent: s.id === currentId,
    }));
  }

  async revoke(id: string, userId: string): Promise<void> {
    await this.sessions.remove(id, userId);
    this.changes.publish({ signedOut: userId });
  }

  async revokeOthers(userId: string, keepId: string): Promise<void> {
    await this.sessions.removeOthers(userId, keepId);
    this.changes.publish({ signedOut: userId });
  }
}
