import { z } from 'zod';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** `.env` dagi bo'sh qiymat "berilmagan" degani. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => value || undefined, schema.optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    /** API oldida IP manzilini X-Forwarded-For orqali bildiradigan proksilar soni (Next.js = 1). */
    TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(1),
    DATABASE_URL: z.string().min(1),
    /** Foydalanuvchi ko'radigan manzil; Google qaytish manzili va cookie'ning `secure` belgisi shundan. */
    WEB_URL: optional(z.url({ protocol: /^https?$/ })),
    /** Berilmasa email yuborilmaydi, matni logga yoziladi (faqat lokal WEB_URL bilan). */
    SMTP_URL: optional(z.string()),
    MAIL_FROM: optional(z.string()),
    GOOGLE_CLIENT_ID: optional(z.string()),
    GOOGLE_CLIENT_SECRET: optional(z.string()),
  })
  .superRefine((v, ctx) => {
    const require = (name: 'WEB_URL' | 'SMTP_URL' | 'MAIL_FROM', reason: string) => {
      if (!v[name]) ctx.addIssue({ code: 'custom', path: [name], message: `${reason} majburiy` });
    };
    if (v.NODE_ENV === 'production') require('WEB_URL', 'Production uchun');
    if (v.WEB_URL && !LOCAL_HOSTS.includes(new URL(v.WEB_URL).hostname)) {
      require('SMTP_URL', "WEB_URL lokal bo'lmaganda");
      require('MAIL_FROM', "WEB_URL lokal bo'lmaganda");
    }
  })
  .transform((v) => ({
    ...v,
    WEB_URL: v.WEB_URL ?? 'http://localhost:3000',
    MAIL_FROM: v.MAIL_FROM ?? 'Nova <no-reply@localhost>',
  }));

export function parseEnv(source: NodeJS.ProcessEnv) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Env noto'g'ri sozlangan:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}

export const env = parseEnv(process.env);
