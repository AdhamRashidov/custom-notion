import type { IncomingMessage } from 'node:http';
import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { WebUrl } from '../application/web-url.js';
import { ForbiddenError } from '../domain/domain-error.js';

const FOREIGN = 'This request came from another site';

/** So'rov o'z saytimizdan kelganmi. `Origin` ni brauzer yozadi, begona sayt uni soxtalashtira olmaydi. */
export function isOwnOrigin({ headers }: IncomingMessage, web: WebUrl): boolean {
  if (!headers.origin || !URL.canParse(headers.origin)) return false;
  const { origin, host } = new URL(headers.origin);
  return origin === new URL(web.to('/')).origin || host === headers['x-forwarded-host'];
}

/** JSON bo'lmagan so'rovlar uchun: begona sayt foydalanuvchi cookie'si bilan yubora olmasin (CSRF). */
@Injectable()
export class OwnOriginGuard implements CanActivate {
  constructor(@Inject(WebUrl) private readonly web: WebUrl) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (isOwnOrigin(ctx.switchToHttp().getRequest<IncomingMessage>(), this.web)) return true;
    throw new ForbiddenError(FOREIGN);
  }
}

/**
 * Hamma o'zgartiruvchi so'rovlar uchun: tanasi yo'q POST'ni begona sahifa (qo'shni subdomen ham) JSON
 * himoyasiga uchramay yubora oladi. `Origin` siz kelgani brauzerdan emas.
 */
@Injectable()
export class ForeignOriginGuard implements CanActivate {
  constructor(@Inject(WebUrl) private readonly web: WebUrl) {}

  canActivate(ctx: ExecutionContext): boolean {
    const request = ctx.switchToHttp().getRequest<IncomingMessage>();
    const isReading = ['GET', 'HEAD', 'OPTIONS'].includes(request.method ?? '');
    if (isReading || !request.headers.origin || isOwnOrigin(request, this.web)) return true;
    throw new ForbiddenError(FOREIGN);
  }
}
