export const workspaceHref = (workspaceId: string) => `/w/${workspaceId}`;

export const pageHref = (page: { workspaceId: string; id: string }) =>
  `${workspaceHref(page.workspaceId)}/p/${page.id}`;

const BASE = 'http://same.origin';

/** `?next=` ga ishonib bo'lmaydi: faqat shu saytdagi manzil o'tadi, qolgani "/" ga aylanadi. */
export function safePath(next = '/'): string {
  if (!URL.canParse(next, BASE)) return '/';
  const { origin, pathname, search, hash } = new URL(next, BASE);
  // "/.//evil.com" tekislangach "//evil.com", ya'ni boshqa sayt manzili bo'lib qoladi
  return origin === BASE && !pathname.startsWith('//') ? pathname + search + hash : '/';
}

/** Kirgan odamga ham login sahifasini ochadi: ikkinchi hisob qo'shiladi. */
export const ADD_ACCOUNT_PARAM = 'add';
export const ADD_ACCOUNT_HREF = `/login?${ADD_ACCOUNT_PARAM}=1`;

export const inviteHref = (token: string) => `/invite/${token}`;

/** Kirish yo'lidagi sahifa manzili; tugagach foydalanuvchi `next` ga qaytadi. */
export const withNext = (path: string, next: string) =>
  next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`;
