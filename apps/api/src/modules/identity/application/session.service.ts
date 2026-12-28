import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { SessionDto, UserDto } from '@nova/shared';
import { SessionRepository } from '../domain/ports.js';
import { hashSecret } from '../domain/secret.js';
import { openSession, shouldTouch, type SignInMethod } from '../domain/session.js';
import type { User } from '../domain/user.js';
import { toUserDto } from './user.dto.js';

export type SignedIn = { user: UserDto; token: string; expiresAt: Date };

@Injectable()
export class SessionService {
  constructor(@Inject(SessionRepository) private readonly sessions: SessionRepository) {}

  async open(user: User, method: SignInMethod, userAgent: string | null): Promise<SignedIn> {
    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashSecret(token);
    const session = openSession({ userId: user.id, tokenHash, method, userAgent });
    await this.sessions.add(session);
    return { user: toUserDto(user), token, expiresAt: session.expiresAt };
  }

  async authenticate(token: string): Promise<{ user: UserDto; sessionId: string } | null> {
    const found = await this.sessions.find(hashSecret(token));
    if (!found) return null;
    if (shouldTouch(found.session)) await this.sessions.touch(found.session.id);
    return { user: toUserDto(found.user), sessionId: found.session.id };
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

  revoke(id: string, userId: string): Promise<void> {
    return this.sessions.remove(id, userId);
  }

  revokeOthers(userId: string, keepId: string): Promise<void> {
    return this.sessions.removeOthers(userId, keepId);
  }
}
