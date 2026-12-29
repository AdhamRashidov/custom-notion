const CHUNK = 0x8000;

/** Katta massiv bir chaqiruvda argumentlar chegarasidan oshadi, shuning uchun bo'laklab. */
export function toBase64(data: Uint8Array): string {
  let text = '';
  for (let i = 0; i < data.length; i += CHUNK) {
    text += String.fromCharCode(...data.subarray(i, i + CHUNK));
  }
  return btoa(text);
}

export const fromBase64 = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
