import { ACTIVE_USER_PARAM, fileIdOf, filePath } from '@nova/shared';
import { boundUser } from '@/lib/api-client';

/** Yuklangan faylning manzili. `<img>` ham shu oynadagi hisob nomidan so'raydi. */
export function fileSrc(id: string, { download = false } = {}): string {
  const user = boundUser();
  const params = new URLSearchParams({
    ...(user && { [ACTIVE_USER_PARAM]: user }),
    ...(download && { download: '1' }),
  });
  return params.size > 0 ? `${filePath(id)}?${params}` : filePath(id);
}

/**
 * Yuklangan fayl yoki tashqi havolani ko'rsatadigan manzil. Boshqasi (`javascript:`, `data:`) uchun
 * null: hujjatga uni boshqa odam yozgan bo'lishi mumkin.
 */
export function mediaSrc(url: string, options?: { download: boolean }): string | null {
  const id = fileIdOf(url);
  if (id) return fileSrc(id, options);
  return /^https?:\/\//i.test(url) && URL.canParse(url) ? url : null;
}
