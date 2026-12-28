import {
  Body,
  Controller,
  createParamDecorator,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Logger,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  type AuthProvidersDto,
  type EmailInput,
  emailSchema,
  type PasswordLoginInput,
  passwordLoginSchema,
  type VerifyCodeInput,
  verifyCodeSchema,
} from '@nova/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../../config/env.js';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { Public } from '../../../shared/presentation/auth.decorators.js';
import { ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { SignInService } from '../application/sign-in.service.js';
import { GoogleOAuth } from '../domain/ports.js';
import { COOKIE_OPTIONS, writeSession } from './session-cookie.js';

const OAUTH_COOKIE = 'nova_oauth';
const oauthRequestSchema = z.object({
  state: z.string(),
  nonce: z.string(),
  codeVerifier: z.string(),
});

const UserAgent = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<Request>().get('user-agent')?.slice(0, 512) ?? null,
);

@Public()
@Controller('auth')
export class SignInController {
  private readonly logger = new Logger(SignInController.name);

  constructor(
    @Inject(SignInService) private readonly signIn: SignInService,
    @Inject(GoogleOAuth) private readonly google: GoogleOAuth,
  ) {}

  @Get('providers')
  providers(): AuthProvidersDto {
    return { google: this.google.enabled };
  }

  @Post('start')
  @HttpCode(200)
  start(@Body(new ZodPipe(emailSchema)) { email }: EmailInput) {
    return this.signIn.start(email);
  }

  /** Qayta yuborish va "Forgot password" uchun. */
  @Post('code')
  @HttpCode(200)
  sendCode(@Body(new ZodPipe(emailSchema)) { email }: EmailInput) {
    return this.signIn.sendCode(email);
  }

  @Post('code/verify')
  @HttpCode(200)
  async verifyCode(
    @Body(new ZodPipe(verifyCodeSchema)) input: VerifyCodeInput,
    @UserAgent() userAgent: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    return writeSession(res, await this.signIn.withCode(input, userAgent));
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(passwordLoginSchema)) input: PasswordLoginInput,
    @UserAgent() userAgent: string | null,
    @Res({ passthrough: true }) res: Response,
  ) {
    return writeSession(res, await this.signIn.withPassword(input, userAgent));
  }

  @Get('google')
  async googleStart(@Res() res: Response): Promise<void> {
    if (!this.google.enabled) throw new NotFoundError('Google sign-in is not available');
    const { url, request } = await this.google.start();
    res.cookie(OAUTH_COOKIE, JSON.stringify(request), { ...COOKIE_OPTIONS, maxAge: 600_000 });
    res.redirect(url);
  }

  /** Brauzer to'g'ridan-to'g'ri shu yerga keladi, shuning uchun xatoda ham sahifaga qaytariladi. */
  @Get('google/callback')
  async googleCallback(
    @Req() req: Request,
    @UserAgent() userAgent: string | null,
    @Res() res: Response,
  ): Promise<void> {
    res.clearCookie(OAUTH_COOKIE, COOKIE_OPTIONS);
    try {
      const request = oauthRequestSchema.parse(JSON.parse(String(req.cookies[OAUTH_COOKIE])));
      const query = new URL(req.originalUrl, env.WEB_URL).search;
      writeSession(res, await this.signIn.withGoogle(query, request, userAgent));
      res.redirect(new URL('/', env.WEB_URL).href);
    } catch (error) {
      this.logger.warn(`Google orqali kirish bajarilmadi: ${String(error)}`);
      res.redirect(new URL('/login?error=google', env.WEB_URL).href);
    }
  }
}
