import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACTIVE_USER_HEADER } from '@nova/shared';
import { UnauthenticatedError } from '../../../shared/domain/domain-error.js';
import {
  type AuthenticatedRequest,
  IS_OPTIONAL_AUTH,
  IS_PUBLIC,
} from '../../../shared/presentation/auth.decorators.js';
import { SessionService } from '../application/session.service.js';
import { readTokens } from './auth-cookies.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const has = (key: string) =>
      this.reflector.getAllAndOverride<boolean>(key, [ctx.getHandler(), ctx.getClass()]);
    if (has(IS_PUBLIC)) return true;
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const found = await this.sessions.authenticate(readTokens(req), req.get(ACTIVE_USER_HEADER));
    if (!found && has(IS_OPTIONAL_AUTH)) return true;
    if (!found) throw new UnauthenticatedError('Please log in');
    req.user = found.user;
    req.sessionId = found.sessionId;
    return true;
  }
}
