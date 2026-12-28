import type { AuthCode } from './auth-code.js';
import type { RateLimit } from './rate-limit.js';
import type { Session } from './session.js';
import type { User } from './user.js';

export type OAuthProfile = { subject: string; email: string; name: string };
export type OAuthRequest = { state: string; nonce: string; codeVerifier: string };

export abstract class UserRepository {
  /** Email band bo'lsa mavjud foydalanuvchini qaytaradi. */
  abstract findOrAdd(user: User): Promise<User>;
  abstract findById(id: string): Promise<User | null>;
  /** Tranzaksiya oxirigacha qatorni qulflaydi: parol shu orada almashib qolmaydi. */
  abstract lockById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findByGoogle(subject: string): Promise<User | null>;
  abstract linkGoogle(userId: string, subject: string): Promise<void>;
  abstract update(id: string, changes: Partial<Pick<User, 'name' | 'passwordHash'>>): Promise<void>;
  /** Onboarding allaqachon tugagan bo'lsa false. */
  abstract completeOnboarding(user: User): Promise<boolean>;
}

export abstract class SessionRepository {
  abstract add(session: Session): Promise<void>;
  /** Muddati o'tmagan sessiya va egasi. */
  abstract find(tokenHash: string): Promise<{ session: Session; user: User } | null>;
  abstract findById(id: string): Promise<Session | null>;
  abstract listActive(userId: string): Promise<Session[]>;
  abstract touch(id: string): Promise<void>;
  abstract remove(id: string, userId: string): Promise<void>;
  abstract removeOthers(userId: string, keepId: string): Promise<void>;
}

export abstract class AuthCodeRepository {
  /** Brauzerning oldingi kodini almashtiradi; o'sha emailga hozirgina yuborilgani hali ishlasa false. */
  abstract replace(code: AuthCode): Promise<boolean>;
  /** Urinishni hisoblaydi va xeshni qaytaradi; muddati yoki urinishlari tugagan bo'lsa null. */
  abstract attempt(flowHash: string, email: string): Promise<string | null>;
  /** Kodni o'chiradi; parallel so'rovlardan faqat bittasi true oladi. */
  abstract consume(flowHash: string, codeHash: string): Promise<boolean>;
}

export abstract class RateLimiter {
  /** Kvotalardan biri tugagan bo'lsa RateLimitedError tashlaydi. */
  abstract consume(limit: RateLimit): Promise<void>;
  /** Hisobga olinmasligi kerak bo'lgan bitta urinishni qaytaradi. */
  abstract refund(limit: RateLimit): Promise<void>;
}

export abstract class PasswordHasher {
  abstract hash(password: string): Promise<string>;
  /** hash null bo'lsa ham bir xil vaqt sarflaydi (email borligini vaqtdan bilib bo'lmasin). */
  abstract verify(password: string, hash: string | null): Promise<boolean>;
}

export abstract class Mailer {
  abstract sendCode(email: string, code: string): Promise<void>;
}

export abstract class GoogleOAuth {
  abstract readonly enabled: boolean;
  abstract start(): Promise<{ url: string; request: OAuthRequest }>;
  /** Tasdiqlanmagan email yoki yaroqsiz javobda xato tashlaydi. */
  abstract finish(callbackQuery: string, request: OAuthRequest): Promise<OAuthProfile>;
}
