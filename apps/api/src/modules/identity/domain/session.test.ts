import { describe, expect, it } from 'vitest';
import { canResetPassword, openSession, shouldTouch, type SignInMethod } from './session.js';

const MINUTE = 60_000;
const start = new Date('2026-01-01T00:00:00Z');
const after = (ms: number) => new Date(start.getTime() + ms);
const session = (method: SignInMethod = 'code') =>
  openSession({ userId: 'u', tokenHash: 't', method, userAgent: null }, start);

describe('sessiya', () => {
  it('30 kun amal qiladi', () => {
    expect(session().expiresAt).toEqual(after(30 * 24 * 60 * MINUTE));
  });

  it('parolni eski parolsiz faqat email kodi bilan va 15 daqiqa ichida tiklash mumkin', () => {
    expect(canResetPassword(session(), after(15 * MINUTE - 1))).toBe(true);
    expect(canResetPassword(session(), after(15 * MINUTE))).toBe(false);
    expect(canResetPassword(session('password'), start)).toBe(false);
    expect(canResetPassword(session('google'), start)).toBe(false);
  });

  it('faollik vaqti 5 daqiqadan keyin yangilanadi', () => {
    expect(shouldTouch(session(), after(5 * MINUTE))).toBe(false);
    expect(shouldTouch(session(), after(5 * MINUTE + 1))).toBe(true);
  });
});
