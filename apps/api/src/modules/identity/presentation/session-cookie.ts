import { SESSION_COOKIE, type UserDto } from '@nova/shared';
import type { CookieOptions, Response } from 'express';
import { env } from '../../../config/env.js';
import type { SignedIn } from '../application/session.service.js';
import { SESSION_TTL_MS } from '../domain/session.js';

export const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
  path: '/',
};

export function writeSession(res: Response, { user, token }: SignedIn): UserDto {
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS });
  return user;
}

export function clearSession(res: Response): void {
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}
