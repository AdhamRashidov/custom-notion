import { SESSION_COOKIE } from '@nova/shared';
import { type NextRequest, NextResponse } from 'next/server';

/** Faqat tezkor yo'naltirish. Haqiqiy tekshiruv har so'rovda API'da (AuthGuard) bo'ladi. */
export function proxy(req: NextRequest) {
  if (req.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL('/login', req.url));
}

export const config = { matcher: ['/', '/w/:path*', '/onboarding', '/reset-password'] };
