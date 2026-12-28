import { SESSION_COOKIE } from '@nova/shared';
import { type NextRequest, NextResponse } from 'next/server';
import { API_URL } from '@/lib/api-url';
import { ADD_ACCOUNT_PARAM, safePath, withNext } from '@/lib/routes';

const AUTH_PAGES = ['/login', '/signup'];

/** Cookie eskirgan bo'lishi mumkin; API'dan so'ralmasa "/" va "/login" orasida sikl paydo bo'ladi. */
async function isSignedIn(req: NextRequest): Promise<boolean> {
  if (!req.cookies.has(SESSION_COOKIE)) return false;
  try {
    const cookie = req.cookies.toString();
    const res = await fetch(`${API_URL}/api/v1/auth/me`, { headers: { cookie } });
    return res.ok;
  } catch {
    return false;
  }
}

/** Faqat tezkor yo'naltirish. Haqiqiy tekshiruv har so'rovda API'da (AuthGuard) bo'ladi. */
export async function proxy(req: NextRequest) {
  const { pathname, search, searchParams } = req.nextUrl;
  const redirect = (path: string) => NextResponse.redirect(new URL(path, req.url));

  if (AUTH_PAGES.includes(pathname)) {
    const next = safePath(searchParams.get('next') ?? undefined);
    // Google xatosi ham shu sahifada ko'rsatiladi
    const mustShow = searchParams.has(ADD_ACCOUNT_PARAM) || searchParams.has('error');
    return !mustShow && (await isSignedIn(req)) ? redirect(next) : NextResponse.next();
  }
  return req.cookies.has(SESSION_COOKIE)
    ? NextResponse.next()
    : redirect(withNext('/login', pathname + search));
}

export const config = {
  matcher: [
    '/',
    '/w/:path*',
    '/invite/:path*',
    '/onboarding',
    '/reset-password',
    '/login',
    '/signup',
  ],
};
