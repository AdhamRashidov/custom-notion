import { z } from 'zod';
import { idSchema, textSchema } from './primitives.js';

const MB = 1024 * 1024;
export const FILE_MAX_BYTES = 100 * MB;
/**
 * Fayl shunday bo'laklab yuboriladi va saqlanadi: proksi katta so'rovni kesadi, uzilganda esa faqat
 * bitta bo'lak qayta ketadi.
 */
export const FILE_CHUNK_BYTES = 2 * MB;

export const fileChunkCount = (size: number) => Math.ceil(size / FILE_CHUNK_BYTES);
export const fileChunkLength = (size: number, index: number) =>
  Math.max(0, Math.min(FILE_CHUNK_BYTES, size - index * FILE_CHUNK_BYTES));

export const FILE_NAME_MAX = 255;
export const FILE_TOO_LARGE = `Files can be up to ${FILE_MAX_BYTES / MB} MB`;

/** Id'ni klient beradi: qayta yuborilgan so'rov ikkinchi fayl yaratmaydi. */
export const startUploadSchema = z.object({
  id: idSchema,
  name: textSchema(FILE_NAME_MAX)
    .overwrite((name) => name.replace(/[\p{Cc}/\\]+/gu, ' ').trim())
    .min(1, 'The file needs a name'),
  size: z.int().min(1, 'This file is empty').max(FILE_MAX_BYTES, FILE_TOO_LARGE),
});
export type StartUploadInput = z.infer<typeof startUploadSchema>;

/** `mime` ni server faylning o'zidan aniqlaydi; tanilmagani `application/octet-stream`. */
export type FileDto = { id: string; name: string; mime: string; size: number };

export type FileKind = 'image' | 'video' | 'audio' | 'file';
export function fileKind(mime: string): FileKind {
  const [group] = mime.split('/');
  return group === 'image' || group === 'video' || group === 'audio' ? group : 'file';
}

const FILE_PATH = '/api/v1/files/';
/** Sahifa matnida fayl shu manzil bilan turadi. */
export const filePath = (id: string) => FILE_PATH + id;
/** Ikonka va muqovada emoji yoki rang o'rnida yuklangan rasm turganini ajratadi. */
export const isFileId = (value: string) => idSchema.safeParse(value).success;
/** Tashqi havola bo'lsa null. */
export function fileIdOf(url: string): string | null {
  const id = url.startsWith(FILE_PATH) ? url.slice(FILE_PATH.length) : null;
  return id && isFileId(id) ? id : null;
}
