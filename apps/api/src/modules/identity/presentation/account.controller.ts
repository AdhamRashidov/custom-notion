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
  Req,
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
import type { Request, Response } from 'express';
import {
  type AuthenticatedRequest,
  CurrentUser,
} from '../../../shared/presentation/auth.decorators.js';
import { IdPipe, ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { AccountService } from '../application/account.service.js';
import { BrowserAccountsService } from '../application/browser-accounts.service.js';
import { SessionService } from '../application/session.service.js';
import { readTokens, writeTokens } from './auth-cookies.js';

const SessionId = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().sessionId,
);

@Controller('auth')
export class AccountController {
  constructor(
    @Inject(AccountService) private readonly account: AccountService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(BrowserAccountsService) private readonly accounts: BrowserAccountsService,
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

  @Get('accounts')
  listAccounts(@CurrentUser() user: UserDto, @Req() req: Request) {
    return this.accounts.list(readTokens(req), user.id);
  }

  @Post('accounts/:id/switch')
  @HttpCode(200)
  async switchAccount(
    @Param('id', IdPipe) id: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    writeTokens(res, await this.accounts.switchTo(readTokens(req), id));
  }

  /** Faqat shu hisobdan; brauzerdagi boshqalari ochiq qoladi. */
  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentUser() user: UserDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    writeTokens(res, await this.accounts.remove(readTokens(req), user.id));
  }

  @Post('logout/all')
  @HttpCode(200)
  async logoutAll(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.accounts.removeAll(readTokens(req));
    writeTokens(res, []);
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
