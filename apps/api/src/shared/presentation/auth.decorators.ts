import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { UserDto } from '@nova/shared';
import type { Request } from 'express';

export type AuthenticatedRequest = Request & { user: UserDto; sessionId: string };

export const IS_PUBLIC = 'isPublic';
/** Barcha marshrutlar sukut bo'yicha himoyalangan; faqat shu dekorator ochadi. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
