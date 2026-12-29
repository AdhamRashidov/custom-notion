import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACTIVE_USER_HEADER, ACTIVE_USER_PARAM } from '@nova/shared';
import { UnauthenticatedError } from '../../../shared/domain/domain-error.js';
import {
  type AuthenticatedRequest,
  IS_OPTIONAL_AUTH,
  IS_PUBLIC,
} from '../../../shared/presentation/auth.decorators.js';
import {
  RequestAuthenticator,
  type SignedInRequest,
} from '../../../shared/presentation/request-authenticator.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(RequestAuthenticator) private readonly requests: RequestAuthenticator,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const has = (key: string) =>
      this.reflector.getAllAndOverride<boolean>(key, [ctx.getHandler(), ctx.getClass()]);
    if (has(IS_PUBLIC)) return true;
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const found = await this.identify(req);
    if (!found && has(IS_OPTIONAL_AUTH)) return true;
    if (!found) throw new UnauthenticatedError('Please log in');
    req.user = found.user;
    req.sessionId = found.sessionId;
    return true;
  }

  private async identify(req: AuthenticatedRequest): Promise<SignedInRequest | null> {
    const linked = req.query[ACTIVE_USER_PARAM];
    if (typeof linked === 'string') {
      const found = await this.requests.authenticate(req, linked);
      // Boshqa odam yuborgan rasm manzili: ochgan odam o'z hisobi bilan ko'radi
      if (found) return found;
    }
    return this.requests.authenticate(req, req.get(ACTIVE_USER_HEADER));
  }
}
