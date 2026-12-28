import { z } from 'zod';

/**
 * Bazaga yoziladigan har qanday matn. Postgres null baytni qabul qilmaydi, yolg'iz surrogatni esa
 * almashtirib saqlaydi: ikkalasi ham shu yerda hal qilinadi.
 */
export const textSchema = (max: number) =>
  z
    .string()
    .overwrite((value) => value.toWellFormed())
    .max(max, `Use at most ${max} characters`)
    .refine((value) => !value.includes('\u0000'), 'Remove unsupported characters');

/** Bir qatorli majburiy nom. */
export const nameSchema = (emptyMessage: string) =>
  textSchema(80)
    .overwrite((value) => value.trim())
    .min(1, emptyMessage);

export const emailAddressSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254));

/** Postgres UUID'ni kichik harfda qaytaradi; taqqoslash to'g'ri bo'lishi uchun kirishda ham shunday. */
export const idSchema = z.uuid('Invalid id').toLowerCase();
