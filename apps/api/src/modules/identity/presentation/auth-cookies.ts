import { randomBytes } from 'node:crypto';
import { SESSION_COOKIE, type UserDto } from '@nova/shared';
import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../../config/env.js';
import type { SignedIn } from '../application/session.service.js';

const FLOW_COOKIE = 'nova_flow';
const OAUTH_COOKIE = 'nova_oauth';
const OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.WEB_URL.startsWith('https:'),
  path: '/',
};
/** Kirish jarayoni davomida kerak bo'ladigan cookie'lar uchun. */
const SHORT_LIVED: CookieOptions = { ...OPTIONS, maxAge: 10 * 60_000 };

/** Cookie qiymatini foydalanuvchi yuboradi, `j:` prefiksi bilan u obyekt ham bo'lib kelishi mumkin. */
function read(req: Request, name: string): string | null {
  const value: unknown = req.cookies[name];
  return typeof value === 'string' && value ? value : null;
}

export const readSession = (req: Request) => read(req, SESSION_COOKIE);

export function writeSession(res: Response, { user, token, expiresAt }: SignedIn): UserDto {
  res.cookie(SESSION_COOKIE, token, { ...OPTIONS, expires: expiresAt });
  return user;
}

export const clearSession = (res: Response) => res.clearCookie(SESSION_COOKIE, OPTIONS);

/** Kodni so'ragan brauzer belgisi; qayta yuborishda o'zgarmaydi. */
export function openFlow(req: Request, res: Response): string {
  const flow = readFlow(req) || randomBytes(32).toString('base64url');
  res.cookie(FLOW_COOKIE, flow, SHORT_LIVED);
  return flow;
}

/** Cookie bo'lmasa bo'sh satr: unga mos kod hech qachon yaratilmaydi. */
export const readFlow = (req: Request) => read(req, FLOW_COOKIE) ?? '';
export const clearFlow = (res: Response) => res.clearCookie(FLOW_COOKIE, OPTIONS);

export const writeOAuth = (res: Response, request: object) =>
  res.cookie(OAUTH_COOKIE, JSON.stringify(request), SHORT_LIVED);

/** Bir martalik: o'qilishi bilan o'chiriladi. */
export function takeOAuth(req: Request, res: Response): unknown {
  res.clearCookie(OAUTH_COOKIE, OPTIONS);
  return JSON.parse(read(req, OAUTH_COOKIE) ?? 'null');
}
