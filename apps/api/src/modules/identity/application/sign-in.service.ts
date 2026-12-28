import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthStartDto,
  CODE_RESEND_SECONDS,
  type PasswordLoginInput,
  type VerifyCodeInput,
} from '@nova/shared';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { RateLimitedError, RuleViolationError } from '../../../shared/domain/domain-error.js';
import { hashCode, issueCode } from '../domain/auth-code.js';
import {
  AuthCodeRepository,
  GoogleOAuth,
  Mailer,
  type OAuthRequest,
  PasswordHasher,
  RateLimiter,
  UserRepository,
} from '../domain/ports.js';
import { createUser } from '../domain/user.js';
import { SessionService, type SignedIn } from './session.service.js';

const HOUR = 3_600_000;
const CODES_PER_HOUR = 6;
const PASSWORD_ATTEMPTS = { limit: 10, windowMs: HOUR / 4 };
const cooldownKey = (email: string) => `code-cooldown:${email}`;

@Injectable()
export class SignInService {
  constructor(
    @Inject(UserRepository) private readonly users: UserRepository,
    @Inject(AuthCodeRepository) private readonly codes: AuthCodeRepository,
    @Inject(RateLimiter) private readonly limiter: RateLimiter,
    @Inject(PasswordHasher) private readonly hasher: PasswordHasher,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(GoogleOAuth) private readonly google: GoogleOAuth,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Notion kabi: paroli bor hisobdan parol so'raladi, qolganlarga (yangilarga ham) kod ketadi. */
  async start(email: string): Promise<AuthStartDto> {
    const user = await this.users.findByEmail(email);
    if (user?.passwordHash) return { next: 'password' };
    await this.sendCode(email);
    return { next: 'code' };
  }

  async sendCode(email: string): Promise<void> {
    // Hozirgina yuborilgan kod hali amal qiladi, ikkinchi xat shart emas
    if (!(await this.limiter.consume(cooldownKey(email), 1, CODE_RESEND_SECONDS * 1000))) return;
    if (!(await this.limiter.consume(`code:${email}`, CODES_PER_HOUR, HOUR))) {
      await this.limiter.reset(cooldownKey(email));
      throw new RateLimitedError('Too many codes requested. Try again in an hour');
    }
    const { code, record } = issueCode(email);
    await this.codes.replace(record);
    try {
      await this.mailer.sendCode(email, code);
    } catch (cause) {
      await this.limiter.reset(cooldownKey(email));
      throw cause;
    }
  }

  async withCode({ email, code }: VerifyCodeInput, userAgent: string | null): Promise<SignedIn> {
    const expected = await this.codes.attempt(email);
    const matches = expected !== null && expected === hashCode(email, code);
    if (!matches || !(await this.codes.consume(email, expected))) {
      throw new RuleViolationError('That code is incorrect or expired');
    }
    await this.limiter.reset(cooldownKey(email));
    const user = await this.users.findOrAdd(createUser(email));
    return this.sessions.open(user, 'code', userAgent);
  }

  async withPassword(
    { email, password }: PasswordLoginInput,
    userAgent: string | null,
  ): Promise<SignedIn> {
    const key = `password:${email}`;
    if (!(await this.limiter.consume(key, PASSWORD_ATTEMPTS.limit, PASSWORD_ATTEMPTS.windowMs))) {
      throw new RateLimitedError(
        'Too many attempts. Try again in 15 minutes or reset your password',
      );
    }
    const user = await this.users.findByEmail(email);
    const valid = await this.hasher.verify(password, user?.passwordHash ?? null);
    if (!user || !valid) throw new RuleViolationError('Incorrect password');
    await this.limiter.reset(key);
    return this.sessions.open(user, 'password', userAgent);
  }

  /** Google tasdiqlagan email mavjud hisobga ulanadi: bizda ham har bir email kod bilan tasdiqlangan. */
  async withGoogle(
    callbackQuery: string,
    request: OAuthRequest,
    userAgent: string | null,
  ): Promise<SignedIn> {
    const profile = await this.google.finish(callbackQuery, request);
    const user = await this.uow.run(async () => {
      const linked = await this.users.findByGoogle(profile.subject);
      if (linked) return linked;
      const owner = await this.users.findOrAdd(
        createUser(profile.email.toLowerCase(), profile.name),
      );
      await this.users.linkGoogle(owner.id, profile.subject);
      return owner;
    });
    return this.sessions.open(user, 'google', userAgent);
  }
}
