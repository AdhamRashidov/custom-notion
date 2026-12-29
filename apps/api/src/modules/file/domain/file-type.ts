export const UNKNOWN_TYPE = 'application/octet-stream';
const SVG = 'image/svg+xml';
const PDF = 'application/pdf';

const HEAD_BYTES = 4_096;
const SVG_START =
  /^\uFEFF?\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*|<!DOCTYPE\s+svg[^>]*>\s*)*<svg[\s>]/i;

/** Mijoz aytgan turga ishonilmaydi: HTML "rasm" deb yuborilishi mumkin. Tanilmagan fayl faqat yuklab olinadi. */
export function detectType(content: Uint8Array): string {
  const head = Buffer.from(content.subarray(0, HEAD_BYTES));
  const text = head.toString('latin1');
  const at = (offset: number, signature: string) => text.startsWith(signature, offset);
  if (at(0, '\x89PNG\r\n\x1a\n')) return 'image/png';
  if (at(0, '\xff\xd8\xff')) return 'image/jpeg';
  if (at(0, 'GIF87a') || at(0, 'GIF89a')) return 'image/gif';
  if (at(0, 'BM') && at(6, '\0\0\0\0')) return 'image/bmp';
  if (at(0, '\0\0\x01\0')) return 'image/x-icon';
  if (at(0, '%PDF-')) return PDF;
  if (at(0, 'RIFF')) {
    if (at(8, 'WEBP')) return 'image/webp';
    return at(8, 'WAVE') ? 'audio/wav' : UNKNOWN_TYPE;
  }
  if (at(4, 'ftyp')) return isoMediaType(text.slice(8, 12));
  if (at(0, '\x1aE\xdf\xa3')) return text.includes('webm') ? 'video/webm' : UNKNOWN_TYPE;
  if (at(0, 'OggS')) return text.includes('theora') ? 'video/ogg' : 'audio/ogg';
  if (at(0, 'fLaC')) return 'audio/flac';
  if (at(0, 'ID3') || /^\xff[\xfa\xfb\xf2\xf3]/.test(text)) return 'audio/mpeg';
  if (/^\xff[\xf0\xf1\xf8\xf9]/.test(text)) return 'audio/aac';
  return SVG_START.test(head.toString('utf8')) ? SVG : UNKNOWN_TYPE;
}

/** MP4 oilasi: rasm, ovoz va video bir xil qobiqda. HEIC'ni ko'p brauzer ko'rsatmaydi. */
function isoMediaType(brand: string): string {
  if (brand === 'avif' || brand === 'avis') return 'image/avif';
  if (/^(hei|hev|mif|msf)/.test(brand)) return UNKNOWN_TYPE;
  if (/^M4[AB]/.test(brand)) return 'audio/mp4';
  return brand === 'qt  ' ? 'video/quicktime' : 'video/mp4';
}

/** Brauzer o'zida ochishi xavfsiz turlar. SVG ichida skript bo'lishi mumkin: u faqat `<img>` da ko'rinadi. */
export const opensInline = (mime: string) =>
  mime === PDF || (mime !== SVG && /^(image|video|audio)\//.test(mime));

const NO_SCRIPTS =
  "default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'";

/** Fayl o'z sahifasida ochilganda bizning saytimiz nomidan hech narsa bajara olmasin. */
export function contentPolicy(mime: string): string | null {
  // PDF va video ko'ruvchisi `sandbox` ichida ishlamaydi, skript esa ularda baribir yo'q
  if (mime === PDF) return null;
  return /^(video|audio)\//.test(mime) ? NO_SCRIPTS : `${NO_SCRIPTS}; sandbox`;
}
