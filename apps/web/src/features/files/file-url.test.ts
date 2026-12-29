import { filePath } from '@nova/shared';
import { expect, it } from 'vitest';
import { mediaSrc } from './file-url';

const ID = '7f1a4c52-8a51-4d6b-9d0e-0a6d1f2b3c4d';

it("faqat yuklangan fayl va http(s) havola ko'rsatiladi", () => {
  expect(mediaSrc(filePath(ID))).toBe(filePath(ID));
  expect(mediaSrc(filePath(ID), { download: true })).toBe(`${filePath(ID)}?download=1`);
  expect(mediaSrc('https://example.com/a.png')).toBe('https://example.com/a.png');
  for (const url of ['javascript:alert(1)', 'data:text/html,x', '/api/v1/files/../me', '', 'a']) {
    expect(mediaSrc(url)).toBeNull();
  }
});
