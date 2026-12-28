import type { AuthCode } from './auth-code.js';
import type { Session } from './session.js';
import type { User } from './user.js';

export type OAuthProfile = { subject: string; email: string; name: string };
export type OAuthRequest = { state: string; nonce: string; codeVerifier: string };

export abstract class UserRepository {
  /** Email band bo'lsa mavjud foydalanuvchini qaytaradi. */
  abstract findOrAdd(user: User): Promise<User>;
  abstract findById(id: string): Promise<User | null>;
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
  /** Shu emailning oldingi kodini almashtiradi. */
  abstract replace(code: AuthCode): Promise<void>;
  /** Urinishni hisoblaydi va xeshni qaytaradi; muddati yoki urinishlari tugagan bo'lsa null. */
  abstract attempt(email: string): Promise<string | null>;
  /** Kodni bir martalik ishlatadi; parallel so'rovlardan faqat bittasi true oladi. */
  abstract consume(email: string, codeHash: string): Promise<boolean>;
}

export abstract class RateLimiter {
  /** Oynadagi limit tugagan bo'lsa false. */
  abstract consume(key: string, limit: number, windowMs: number): Promise<boolean>;
  abstract reset(key: string): Promise<void>;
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
