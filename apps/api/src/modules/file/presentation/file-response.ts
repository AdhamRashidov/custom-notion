import type { FileDownload } from '../application/file.service.js';

/** Har safar ruxsat qayta so'raladi, o'zgarmagan fayl esa qayta yuklanmaydi (304). */
const CACHE = 'private, no-cache, no-transform';

/** RFC 6266: eski brauzerga ASCII nom, qolganlariga to'liq nom. */
function disposition(name: string, isInline: boolean): string {
  const ascii = name.replace(/[^\x20-\x7e]|["\\%]/g, '_');
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${isInline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

/** Fayl mazmuni hech qachon almashmaydi, shuning uchun id'ning o'zi versiya. */
export const etagOf = (id: string) => `"${id}"`;

export function fileHeaders(
  { file, isInline, contentPolicy }: FileDownload,
  forceDownload: boolean,
): Record<string, string> {
  return {
    ETag: etagOf(file.id),
    'Cache-Control': CACHE,
    'Accept-Ranges': 'bytes',
    'Content-Type': file.mime,
    'Content-Disposition': disposition(file.name, isInline && !forceDownload),
    'Cross-Origin-Resource-Policy': 'same-origin',
    ...(contentPolicy && { 'Content-Security-Policy': contentPolicy }),
  };
}
