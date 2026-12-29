import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserDto } from '@nova/shared';
import type { Request } from 'express';

export type AuthenticatedRequest = Request & { user: UserDto; sessionId: string };

export const IS_PUBLIC = 'isPublic';
/** Barcha marshrutlar sukut bo'yicha himoyalangan; faqat shu dekorator ochadi. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const IS_OPTIONAL_AUTH = 'isOptionalAuth';
/** Kirmagan odam ham so'rashi mumkin (`@ViewerId()` = null); ruxsatni application service hal qiladi. */
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH, true);

/** `@OptionalAuth()` marshrutida so'rovchining id'si, kirmagan bo'lsa null. */
export const ViewerId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<Partial<AuthenticatedRequest>>().user?.id ?? null,
);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
