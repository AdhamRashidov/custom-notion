import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { AccountService } from './application/account.service.js';
import { SessionService } from './application/session.service.js';
import { SignInService } from './application/sign-in.service.js';
import {
  AuthCodeRepository,
  GoogleOAuth,
  Mailer,
  PasswordHasher,
  RateLimiter,
  SessionRepository,
  UserRepository,
} from './domain/ports.js';
import { ExpiredRowsCleaner } from './infrastructure/expired-rows.cleaner.js';
import { DrizzleAuthCodeRepository } from './infrastructure/drizzle-auth-code.repository.js';
import { DrizzleRateLimiter } from './infrastructure/drizzle-rate-limiter.js';
import { DrizzleSessionRepository } from './infrastructure/drizzle-session.repository.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { OpenIdGoogleOAuth } from './infrastructure/openid-google-oauth.js';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher.js';
import { SmtpMailer } from './infrastructure/smtp-mailer.js';
import { AccountController } from './presentation/account.controller.js';
import { AuthGuard } from './presentation/auth.guard.js';
import { SignInController } from './presentation/sign-in.controller.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [SignInController, AccountController],
  providers: [
    SignInService,
    AccountService,
    SessionService,
    ExpiredRowsCleaner,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: SessionRepository, useClass: DrizzleSessionRepository },
    { provide: AuthCodeRepository, useClass: DrizzleAuthCodeRepository },
    { provide: RateLimiter, useClass: DrizzleRateLimiter },
    { provide: PasswordHasher, useClass: ScryptPasswordHasher },
    { provide: Mailer, useClass: SmtpMailer },
    { provide: GoogleOAuth, useClass: OpenIdGoogleOAuth },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class IdentityModule {}
