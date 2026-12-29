import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import {
  RequestAuthenticator,
  type SignedInRequest,
} from '../../../shared/presentation/request-authenticator.js';
import { SessionService } from '../application/session.service.js';
import { readTokens } from './auth-cookies.js';

@Injectable()
export class CookieAuthenticator extends RequestAuthenticator {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {
    super();
  }

  async authenticate(req: Request, userId?: string): Promise<SignedInRequest | null> {
    const found = await this.sessions.authenticate(readTokens(req), userId);
    if (!found) return null;
    const { user, sessionId, token } = found;
    const isActive = async () => (await this.sessions.authenticate([token])) !== null;
    return { user, sessionId, isActive };
  }
}
