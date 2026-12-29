import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { WorkspaceModule } from '../workspace/workspace.module.js';
import { AccountService } from './application/account.service.js';
import { BrowserAccountsService } from './application/browser-accounts.service.js';
import { SessionService } from './application/session.service.js';
import { SignInService } from './application/sign-in.service.js';
import {
  AuthCodeRepository,
  GoogleOAuth,
  PasswordHasher,
  SessionRepository,
  UserRepository,
} from './domain/ports.js';
import { ExpiredRowsCleaner } from './infrastructure/expired-rows.cleaner.js';
import { DrizzleAuthCodeRepository } from './infrastructure/drizzle-auth-code.repository.js';
import { DrizzleSessionRepository } from './infrastructure/drizzle-session.repository.js';
import { DrizzleUserRepository } from './infrastructure/drizzle-user.repository.js';
import { OpenIdGoogleOAuth } from './infrastructure/openid-google-oauth.js';
import { ScryptPasswordHasher } from './infrastructure/scrypt-password-hasher.js';
import { RequestAuthenticator } from '../../shared/presentation/request-authenticator.js';
import { AccountController } from './presentation/account.controller.js';
import { AuthGuard } from './presentation/auth.guard.js';
import { CookieAuthenticator } from './presentation/cookie-authenticator.js';
import { SignInController } from './presentation/sign-in.controller.js';

@Module({
  imports: [WorkspaceModule],
  controllers: [SignInController, AccountController],
  providers: [
    SignInService,
    AccountService,
    SessionService,
    BrowserAccountsService,
    ExpiredRowsCleaner,
    { provide: UserRepository, useClass: DrizzleUserRepository },
    { provide: SessionRepository, useClass: DrizzleSessionRepository },
    { provide: AuthCodeRepository, useClass: DrizzleAuthCodeRepository },
    { provide: PasswordHasher, useClass: ScryptPasswordHasher },
    { provide: GoogleOAuth, useClass: OpenIdGoogleOAuth },
    { provide: RequestAuthenticator, useClass: CookieAuthenticator },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [RequestAuthenticator],
})
export class IdentityModule {}
