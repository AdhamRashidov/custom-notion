import { Inject, Injectable } from '@nestjs/common';
import {
  type AuthProvidersDto,
  type AuthStartDto,
  type PasswordLoginInput,
  type VerifyCodeInput,
} from '@nova/shared';
import { Mailer } from '../../../shared/application/mailer.js';
import { RateLimiter } from '../../../shared/application/rate-limiter.js';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';
import { hashCode, issueCode } from '../domain/auth-code.js';
import {
  AuthCodeRepository,
  GoogleOAuth,
  type OAuthRequest,
  PasswordHasher,
  UserRepository,
} from '../domain/ports.js';
import { codeLimit, passwordLimit } from '../domain/rate-limit.js';
import { hashSecret } from '../domain/secret.js';
import { createUser } from '../domain/user.js';
import { codeEmail } from './code-email.js';
import { SessionService, type SignedIn } from './session.service.js';

/** `flow` kodni so'ragan brauzerning tasodifiy belgisi. */
type CodeRequest = { email: string; flow: string; ip: string };
type Client = { ip: string; userAgent: string | null };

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
  async start(request: CodeRequest): Promise<AuthStartDto> {
    const user = await this.users.findByEmail(request.email);
    if (user?.passwordHash) return { next: 'password' };
    await this.sendCode(request);
    return { next: 'code' };
  }

  async sendCode({ email, flow, ip }: CodeRequest): Promise<void> {
    const limit = codeLimit(email, ip);
    await this.limiter.consume(limit);
    const { code, record } = issueCode(hashSecret(flow), email);
    // Hozirgina yuborilgan kod hali amal qiladi, ikkinchi xat shart emas
    if (!(await this.codes.replace(record))) return this.limiter.refund(limit);
    try {
      await this.mailer.send(codeEmail(email, code));
    } catch (cause) {
      await this.codes.consume(record.flowHash, record.codeHash);
      await this.limiter.refund(limit);
      throw cause;
    }
  }

  async withCode(
    { email, code }: VerifyCodeInput,
    flow: string,
    userAgent: string | null,
  ): Promise<SignedIn> {
    const flowHash = hashSecret(flow);
    const expected = await this.codes.attempt(flowHash, email);
    const matches = expected !== null && expected === hashCode(email, code);
    if (!matches || !(await this.codes.consume(flowHash, expected))) {
      throw new RuleViolationError('That code is incorrect or expired');
    }
    const user = await this.users.findOrAdd(createUser(email));
    return this.sessions.open(user, 'code', userAgent);
  }

  async withPassword({ email, password }: PasswordLoginInput, client: Client): Promise<SignedIn> {
    const limit = passwordLimit(email, client.ip);
    await this.limiter.consume(limit);
    const user = await this.users.findByEmail(email);
    const valid = await this.hasher.verify(password, user?.passwordHash ?? null);
    if (!user || !valid) throw new RuleViolationError('Incorrect password');
    const signedIn = await this.uow.run(async () => {
      // Tekshiruv sekin: shu orada parol almashgan bo'lsa eskisi bilan sessiya ochilmaydi
      const latest = await this.users.lockById(user.id);
      if (latest?.passwordHash !== user.passwordHash) {
        throw new RuleViolationError('Incorrect password');
      }
      return this.sessions.open(latest, 'password', client.userAgent);
    });
    await this.limiter.refund(limit);
    return signedIn;
  }

  providers(): AuthProvidersDto {
    return { google: this.google.enabled };
  }

  startGoogle(): Promise<{ url: string; request: OAuthRequest }> {
    return this.google.start();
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
