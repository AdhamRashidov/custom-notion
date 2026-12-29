import { randomUUID } from 'node:crypto';
import { FILE_CHUNK_BYTES, type FileDto } from '@nova/shared';
import type { signUp } from './helpers.js';

export type Client = Awaited<ReturnType<typeof signUp>>;

const OWN_ORIGIN = 'http://localhost:3000';
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

export const startUpload = (
  user: Client,
  pageId: string,
  file: { id?: string; name?: string; size: number },
  status = 201,
) => {
  const body = { id: randomUUID(), name: 'rasm.png', ...file };
  return user.call('post', `/pages/${pageId}/files`, body, status).then(() => body.id);
};

export const putChunk = (
  user: Client,
  id: string,
  index: number,
  data: Buffer,
  origin = OWN_ORIGIN,
) =>
  user.agent
    .put(`/api/v1/files/${id}/chunks/${index}`)
    .set('Origin', origin)
    .set('Content-Type', 'application/octet-stream')
    .send(data);

/** Faylni brauzer kabi bo'laklab yuklaydi. */
export async function upload(user: Client, pageId: string, data = PNG, name = 'rasm.png') {
  const id = await startUpload(user, pageId, { name, size: data.length });
  for (let index = 0; index * FILE_CHUNK_BYTES < data.length; index++) {
    const from = index * FILE_CHUNK_BYTES;
    const res = await putChunk(user, id, index, data.subarray(from, from + FILE_CHUNK_BYTES));
    if (res.status !== 200) throw new Error(`chunk ${index}: ${res.status} ${res.text}`);
  }
  return user.call<FileDto>('post', `/files/${id}/complete`, {}, 200);
}
