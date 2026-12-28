import { randomUUID } from 'node:crypto';

const MINUTE = 60_000;
export const SESSION_TTL_MS = 30 * 24 * 60 * MINUTE;
const RESET_WINDOW_MS = 15 * MINUTE;
const ACTIVITY_STEP_MS = 5 * MINUTE;

export type SignInMethod = 'code' | 'password' | 'google';
export type Session = {
  id: string;
  tokenHash: string;
  userId: string;
  method: SignInMethod;
  userAgent: string | null;
  createdAt: Date;
  lastActiveAt: Date;
  expiresAt: Date;
};

type NewSession = Pick<Session, 'tokenHash' | 'userId' | 'method' | 'userAgent'>;

export function openSession(input: NewSession, now = new Date()): Session {
  return {
    ...input,
    id: randomUUID(),
    createdAt: now,
    lastActiveAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  };
}

/** Hozirgina email kodi bilan kirgan odam eski parolsiz yangisini qo'ya oladi ("Forgot password"). */
export function canResetPassword(session: Session, now = new Date()): boolean {
  return session.method === 'code' && now.getTime() - session.createdAt.getTime() < RESET_WINDOW_MS;
}

/** Har so'rovda bazaga yozmaslik uchun faollik vaqti 5 daqiqada bir yangilanadi. */
export function shouldTouch(session: Session, now = new Date()): boolean {
  return now.getTime() - session.lastActiveAt.getTime() > ACTIVITY_STEP_MS;
}
