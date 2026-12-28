const HOUR = 60 * 60_000;
const QUARTER = HOUR / 4;

export type Quota = { key: string; limit: number; windowMs: number };
export type RateLimit = { message: string; quotas: Quota[] };

/*
 * Kvotalar tartib bilan sarflanadi va birinchi tugaganida to'xtaydi. Email bo'yicha umumiy chegara
 * oxirida va kattaroq: bitta manzildan turib begona hisobni bloklab bo'lmaydi.
 */

export const codeLimit = (email: string, ip: string): RateLimit => ({
  message: 'Too many codes requested. Try again in an hour',
  quotas: [
    { key: `code:ip:${ip}`, limit: 60, windowMs: HOUR },
    { key: `code:email-ip:${email}:${ip}`, limit: 6, windowMs: HOUR },
    { key: `code:email:${email}`, limit: 20, windowMs: HOUR },
  ],
});

export const passwordLimit = (email: string, ip: string): RateLimit => ({
  message: 'Too many attempts. Try again in 15 minutes or reset your password',
  quotas: [
    { key: `password:ip:${ip}`, limit: 30, windowMs: QUARTER },
    { key: `password:email-ip:${email}:${ip}`, limit: 10, windowMs: QUARTER },
    { key: `password:email:${email}`, limit: 100, windowMs: QUARTER },
  ],
});

export const passwordChangeLimit = (userId: string): RateLimit => ({
  message: 'Too many attempts. Try again in 15 minutes',
  quotas: [{ key: `password-change:${userId}`, limit: 10, windowMs: QUARTER }],
});
