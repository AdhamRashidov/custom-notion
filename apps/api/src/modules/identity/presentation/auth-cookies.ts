import { randomBytes } from 'node:crypto';
import { SESSION_COOKIE } from '@nova/shared';
import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../../config/env.js';
import { MAX_ACCOUNTS } from '../application/browser-accounts.service.js';
import { SESSION_TTL_MS } from '../application/session.service.js';

const FLOW_COOKIE = 'nova_flow';
/** Qolgan hisoblar vergul bilan; faol hisob `SESSION_COOKIE` da. */
const ACCOUNTS_COOKIE = 'nova_accounts';
const OAUTH_COOKIE = 'nova_oauth';
const OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.WEB_URL.startsWith('https:'),
  path: '/',
};
/** Kirish jarayoni davomida kerak bo'ladigan cookie'lar uchun. */
const SHORT_LIVED: CookieOptions = { ...OPTIONS, maxAge: 10 * 60_000 };
const LONG_LIVED: CookieOptions = { ...OPTIONS, maxAge: SESSION_TTL_MS };

/** Cookie qiymatini foydalanuvchi yuboradi, `j:` prefiksi bilan u obyekt ham bo'lib kelishi mumkin. */
function read(req: Request, name: string): string | null {
  const value: unknown = req.cookies[name];
  return typeof value === 'string' && value ? value : null;
}

/** Shu brauzerda ochiq hisoblarning tokenlari; birinchisi sukutdagi hisob. */
export const readTokens = (req: Request): string[] => {
  const active = read(req, SESSION_COOKIE);
  const others = read(req, ACCOUNTS_COOKIE)?.split(',') ?? [];
  // Har bir token bazadan so'raladi: qo'lda yozilgan uzun cookie serverni band qilmasin
  return [...new Set([active, ...others])]
    .filter((token): token is string => Boolean(token))
    .slice(0, MAX_ACCOUNTS);
};

export function writeTokens(res: Response, [active, ...others]: string[]): void {
  const write = (name: string, value?: string) =>
    value ? res.cookie(name, value, LONG_LIVED) : res.clearCookie(name, OPTIONS);
  write(SESSION_COOKIE, active);
  write(ACCOUNTS_COOKIE, others.join());
}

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
