import { expect, it } from 'vitest';
import { hashCode, issueCode, resendCutoff } from './auth-code.js';

const start = new Date('2026-01-01T00:00:00Z');
const after = (ms: number) => new Date(start.getTime() + ms);

it('kod 6 raqamli, 10 daqiqa amal qiladi, yozuvda faqat xeshi bor', () => {
  const { code, record } = issueCode('flow', 'a@b.co', start);
  expect(code).toMatch(/^\d{6}$/);
  expect(record).toEqual({
    flowHash: 'flow',
    email: 'a@b.co',
    codeHash: hashCode('a@b.co', code),
    expiresAt: after(10 * 60_000),
  });
});

it('30 soniya ichida kod yangi hisoblanadi, keyin qayta yuborish mumkin', () => {
  const { expiresAt } = issueCode('flow', 'a@b.co', start).record;
  expect(expiresAt > resendCutoff(after(29_999))).toBe(true);
  expect(expiresAt > resendCutoff(after(30_000))).toBe(false);
});
