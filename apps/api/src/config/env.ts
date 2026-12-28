import { z } from 'zod';

/** `.env` dagi bo'sh qiymat "berilmagan" degani. */
const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    /** Foydalanuvchi ko'radigan manzil; Google qaytish manzili shundan quriladi. */
    WEB_URL: z.url().default('http://localhost:3000'),
    /** Berilmasa email yuborilmaydi, matni logga yoziladi (faqat dev). */
    SMTP_URL: optional,
    MAIL_FROM: z.string().default('Nova <no-reply@localhost>'),
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
  })
  .refine((v) => v.NODE_ENV !== 'production' || v.SMTP_URL, {
    path: ['SMTP_URL'],
    message: 'Production uchun majburiy',
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Env noto'g'ri sozlangan:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
