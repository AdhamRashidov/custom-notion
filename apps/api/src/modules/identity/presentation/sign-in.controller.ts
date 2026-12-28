import {
  Body,
  Controller,
  createParamDecorator,
  type ExecutionContext,
  Get,
  HttpCode,
  Inject,
  Ip,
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
  type UserDto,
  type VerifyCodeInput,
  verifyCodeSchema,
} from '@nova/shared';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../../config/env.js';
import { describeError } from '../../../shared/database-error.js';
import { Public } from '../../../shared/presentation/auth.decorators.js';
import { ZodPipe } from '../../../shared/presentation/zod.pipe.js';
import { BrowserAccountsService } from '../application/browser-accounts.service.js';
import type { SignedIn } from '../application/session.service.js';
import { SignInService } from '../application/sign-in.service.js';
import {
  clearFlow,
  openFlow,
  readFlow,
  readTokens,
  takeOAuth,
  writeOAuth,
  writeTokens,
} from './auth-cookies.js';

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
    @Inject(BrowserAccountsService) private readonly accounts: BrowserAccountsService,
  ) {}

  @Get('providers')
  providers(): AuthProvidersDto {
    return this.signIn.providers();
  }

  @Post('start')
  @HttpCode(200)
  start(
    @Body(new ZodPipe(emailSchema)) { email }: EmailInput,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.signIn.start({ email, ip, flow: openFlow(req, res) });
  }

  /** Qayta yuborish va "Forgot password" uchun. */
  @Post('code')
  @HttpCode(200)
  sendCode(
    @Body(new ZodPipe(emailSchema)) { email }: EmailInput,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.signIn.sendCode({ email, ip, flow: openFlow(req, res) });
  }

  @Post('code/verify')
  @HttpCode(200)
  async verifyCode(
    @Body(new ZodPipe(verifyCodeSchema)) input: VerifyCodeInput,
    @UserAgent() userAgent: string | null,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const signedIn = await this.signIn.withCode(input, readFlow(req), userAgent);
    const user = await this.enter(req, res, signedIn);
    clearFlow(res);
    return user;
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(passwordLoginSchema)) input: PasswordLoginInput,
    @Ip() ip: string,
    @UserAgent() userAgent: string | null,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.enter(req, res, await this.signIn.withPassword(input, { ip, userAgent }));
  }

  @Get('google')
  googleStart(@Res() res: Response): Promise<void> {
    return this.redirectOrFail(res, async () => {
      const { url, request } = await this.signIn.startGoogle();
      writeOAuth(res, request);
      return url;
    });
  }

  @Get('google/callback')
  googleCallback(
    @Req() req: Request,
    @UserAgent() userAgent: string | null,
    @Res() res: Response,
  ): Promise<void> {
    return this.redirectOrFail(res, async () => {
      const request = oauthRequestSchema.parse(takeOAuth(req, res));
      const query = new URL(req.originalUrl, env.WEB_URL).search;
      await this.enter(req, res, await this.signIn.withGoogle(query, request, userAgent));
      return new URL('/', env.WEB_URL).href;
    });
  }

  /** Brauzerda oldin ochilgan hisoblar yopilmaydi. */
  private async enter(req: Request, res: Response, signedIn: SignedIn): Promise<UserDto> {
    writeTokens(res, await this.accounts.add(readTokens(req), signedIn));
    return signedIn.user;
  }

  /** Google marshrutlarini brauzerning o'zi ochadi, shuning uchun xatoda ham JSON emas, sahifa ko'rinadi. */
  private async redirectOrFail(res: Response, target: () => Promise<string>): Promise<void> {
    try {
      res.redirect(await target());
    } catch (error) {
      this.logger.warn(`Google orqali kirish bajarilmadi: ${describeError(error)}`);
      res.redirect(new URL('/login?error=google', env.WEB_URL).href);
    }
  }
}
