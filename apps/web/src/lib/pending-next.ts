import { safePath } from './routes';

const KEY = 'nova:next';

/** Google'dan qaytish doim "/" ga bo'ladi: qayerga borilayotgani shu oynada eslab qolinadi. */
export const rememberNext = (path: string) => sessionStorage.setItem(KEY, path);

/** Bir martalik. */
export function takeNext(): string {
  const path = sessionStorage.getItem(KEY) ?? undefined;
  sessionStorage.removeItem(KEY);
  return safePath(path);
}
