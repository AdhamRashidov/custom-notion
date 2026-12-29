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

const PAGE_PATH = /^\/w\/[^/]+\/p\/([\da-f-]{36})$/i;

/** Sahifani kirmagan odam ham havola orqali o'qiy oladimi. */
async function isPublic(pageId: string): Promise<boolean> {
  try {
    return (await fetch(`${API_URL}/api/v1/pages/${pageId}`)).ok;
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
  const hasSession = req.cookies.has(SESSION_COOKIE);
  const pageId = PAGE_PATH.exec(pathname)?.[1];
  // Eskirgan cookie havolani ochishga xalal bermasin. Sayt ichidagi o'tishda bu tekshiruv ortiqcha
  const isDocument = req.headers.get('sec-fetch-dest') === 'document';
  const isVisitor = async () => !hasSession || (isDocument && !(await isSignedIn(req)));
  if (pageId && (await isVisitor()) && (await isPublic(pageId))) {
    return NextResponse.rewrite(new URL(`/share/${pageId}`, req.url));
  }
  return hasSession ? NextResponse.next() : redirect(withNext('/login', pathname + search));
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
