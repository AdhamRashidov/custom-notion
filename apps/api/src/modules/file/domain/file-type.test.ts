import { describe, expect, it } from 'vitest';
import { contentPolicy, detectType, opensInline, UNKNOWN_TYPE } from './file-type.js';

const bytes = (text: string) => new Uint8Array(Buffer.from(text, 'latin1'));

describe('detectType', () => {
  it.each([
    ['\x89PNG\r\n\x1a\n....', 'image/png'],
    ['\xff\xd8\xff\xe0', 'image/jpeg'],
    ['GIF89a', 'image/gif'],
    ['RIFF\0\0\0\0WEBP', 'image/webp'],
    ['RIFF\0\0\0\0WAVE', 'audio/wav'],
    ['\0\0\0\x18ftypisom', 'video/mp4'],
    ['\0\0\0\x18ftypM4A ', 'audio/mp4'],
    ['\0\0\0\x18ftypavif', 'image/avif'],
    ['\0\0\0\x18ftypheic', UNKNOWN_TYPE],
    ['\x1aE\xdf\xa3....webm', 'video/webm'],
    ['ID3\x04', 'audio/mpeg'],
    ['%PDF-1.7', 'application/pdf'],
    ['<?xml version="1.0"?><!-- a --><svg xmlns="x">', 'image/svg+xml'],
  ])('%j → %s', (head, type) => expect(detectType(bytes(head))).toBe(type));

  it.each(['<html><svg>', '<script>alert(1)</script>', 'alert(1)', 'BMW haqida', ''])(
    'faol yoki notanish mazmun tanilmaydi: %j',
    (head) => expect(detectType(bytes(head))).toBe(UNKNOWN_TYPE),
  );
});

describe('brauzerda ochish', () => {
  it('SVG va notanish fayl faqat yuklab olinadi, skript hech qayerda ishlamaydi', () => {
    expect(['image/svg+xml', UNKNOWN_TYPE].map(opensInline)).toEqual([false, false]);
    expect(['image/png', 'video/mp4', 'application/pdf'].every(opensInline)).toBe(true);
    for (const type of ['image/svg+xml', UNKNOWN_TYPE, 'image/png', 'video/mp4']) {
      expect(contentPolicy(type)).toContain("default-src 'none'");
    }
    expect(contentPolicy(UNKNOWN_TYPE)).toContain('sandbox');
  });
});
