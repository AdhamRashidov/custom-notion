import {
  Body,
  Controller,
  createParamDecorator,
  Delete,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import {
  type OnboardingInput,
  onboardingSchema,
  type SetPasswordInput,
  setPasswordSchema,
  type UpdateProfileInput,
  updateProfileSchema,
  type UserDto,
} from '@nova/shared';
import type { Response } from 'express';
import {
  type AuthenticatedRequest,
  CurrentUser,
} from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { AccountService } from '../application/account.service.js';
import { SessionService } from '../application/session.service.js';
import { clearSession } from './session-cookie.js';

const SessionId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().sessionId,
);

@Controller('auth')
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  @Get('me')
  me(@CurrentUser() user: UserDto) {
    return user;
  }

  @Patch('me')
  rename(
    @Body(new ZodPipe(updateProfileSchema)) { name }: UpdateProfileInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.account.rename(user.id, name);
  }

  @Post('onboarding')
  onboard(
    @Body(new ZodPipe(onboardingSchema)) input: OnboardingInput,
    @CurrentUser() user: UserDto,
  ) {
    return this.account.onboard(user.id, input);
  }

  @Put('password')
  setPassword(
    @Body(new ZodPipe(setPasswordSchema)) input: SetPasswordInput,
    @CurrentUser() user: UserDto,
    @SessionId() sessionId: string,
  ) {
    return this.account.setPassword(user.id, sessionId, input);
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentUser() user: UserDto,
    @SessionId() sessionId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.revoke(sessionId, user.id);
    clearSession(res);
  }

  @Get('sessions')
  listSessions(@CurrentUser() user: UserDto, @SessionId() sessionId: string) {
    return this.sessions.list(user.id, sessionId);
  }

  @Delete('sessions')
  revokeOthers(@CurrentUser() user: UserDto, @SessionId() sessionId: string) {
    return this.sessions.revokeOthers(user.id, sessionId);
  }

  @Delete('sessions/:id')
  revoke(@Param('id', IdPipe) id: string, @CurrentUser() user: UserDto) {
    return this.sessions.revoke(id, user.id);
  }
}
