import { expect, it } from 'vitest';
import { parseEnv } from './env.js';

const base = { DATABASE_URL: 'postgres://localhost/x' };
const mail = { SMTP_URL: 'smtps://smtp.example.com', MAIL_FROM: 'Nova <no-reply@example.com>' };

it("lokal ishlash uchun faqat DATABASE_URL kerak, bo'sh qiymat berilmagan hisoblanadi", () => {
  expect(parseEnv({ ...base, WEB_URL: '', SMTP_URL: '', MAIL_FROM: '' })).toMatchObject({
    WEB_URL: 'http://localhost:3000',
    SMTP_URL: undefined,
    MAIL_FROM: 'Nova <no-reply@localhost>',
    TRUST_PROXY_HOPS: 1,
  });
});

it("lokal bo'lmagan WEB_URL NODE_ENV'dan qat'i nazar SMTP_URL va MAIL_FROM ni talab qiladi", () => {
  const remote = { ...base, WEB_URL: 'https://nova.example.com' };
  expect(() => parseEnv(remote)).toThrow(/SMTP_URL[\s\S]*MAIL_FROM/);
  expect(() => parseEnv({ ...remote, SMTP_URL: mail.SMTP_URL })).toThrow('MAIL_FROM');
  expect(parseEnv({ ...remote, ...mail })).toMatchObject(mail);
});

it('production ochiq berilgan WEB_URL ni talab qiladi', () => {
  expect(() => parseEnv({ ...base, ...mail, NODE_ENV: 'production' })).toThrow('WEB_URL');
});
