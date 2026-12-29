import {
  ACTIVE_USER_HEADER,
  type ApiFailure,
  FILE_CHUNK_BYTES,
  fileChunkCount,
  type FileDto,
} from '@nova/shared';
import { api, ApiError, boundUser, isTemporary, OFFLINE } from '@/lib/api-client';

/** Brauzer bitta serverga oltita ulanish ochadi: ikkitasi boshqa so'rovlarga qoladi. */
const MAX_PARALLEL = 4;
const RETRY_DELAYS_MS = [500, 1_000, 2_000, 4_000, 8_000];
const CHUNK_TIMEOUT_MS = 120_000;

let running = 0;
const waiting: (() => void)[] = [];

/** Hamma yuklashlar uchun umumiy navbat. */
async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  else running++;
  try {
    return await run();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}

function backOnline(signal: AbortSignal): Promise<void> {
  if (navigator.onLine) return Promise.resolve();
  return new Promise((resolve) => {
    window.addEventListener('online', () => resolve(), { once: true, signal });
    signal.addEventListener('abort', () => resolve(), { once: true });
  });
}

/** Vaqtinchalik xatoda kutib qayta urinadi; internet yo'q paytdagi urinish hisoblanmaydi. */
async function persist<T>(run: () => Promise<T>, signal: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try {
      return await run();
    } catch (error) {
      if (!isTemporary(error)) throw error;
      if (!navigator.onLine) {
        await backOnline(signal);
        attempt = -1;
        continue;
      }
      const delay = RETRY_DELAYS_MS[attempt];
      if (delay === undefined) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** `fetch` yuborilgan baytlarni aytmaydi, shuning uchun XHR. */
function putChunk(
  path: string,
  data: Blob,
  onProgress: (bytes: number) => void,
  signal: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const fail = () => {
      onProgress(0);
      const failure = xhr.response as ApiFailure | null;
      reject(new ApiError(failure?.error ?? OFFLINE));
    };
    xhr.open('PUT', path);
    xhr.responseType = 'json';
    xhr.timeout = CHUNK_TIMEOUT_MS;
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    const user = boundUser();
    if (user) xhr.setRequestHeader(ACTIVE_USER_HEADER, user);
    xhr.upload.onprogress = (event) => onProgress(event.loaded);
    xhr.onload = () => {
      if (xhr.status !== 200) return fail();
      onProgress(data.size);
      resolve();
    };
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.onabort = fail;
    xhr.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort);
    xhr.send(data);
  });
}

export type Transfer = {
  id: string;
  pageId: string;
  file: File;
  /** Serverga yetib borgan bo'laklar: qayta urinishda ular yuborilmaydi */
  sent: Set<number>;
};

/** Faylni bo'laklab yuboradi. Uzilib qolsa, o'sha `transfer` bilan davom ettiriladi. */
export async function send(
  { id, pageId, file, sent }: Transfer,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
): Promise<FileDto> {
  const { name, size } = file;
  await persist(() => api('POST', `/pages/${pageId}/files`, { id, name, size }), signal);

  const loaded = new Map<number, number>();
  const report = (index: number, bytes: number) => {
    loaded.set(index, bytes);
    onProgress([...loaded.values()].reduce((sum, part) => sum + part, 0) / size);
  };
  const stop = new AbortController();
  const either = AbortSignal.any([signal, stop.signal]);
  const sendChunk = async (index: number) => {
    const data = file.slice(index * FILE_CHUNK_BYTES, (index + 1) * FILE_CHUNK_BYTES);
    if (!sent.has(index)) {
      const path = `/api/v1/files/${id}/chunks/${index}`;
      await persist(
        () => inTurn(() => putChunk(path, data, (bytes) => report(index, bytes), either)),
        either,
      );
      sent.add(index);
    }
    report(index, data.size);
  };
  try {
    await Promise.all(Array.from({ length: fileChunkCount(size) }, (_, index) => sendChunk(index)));
  } catch (error) {
    stop.abort();
    throw error;
  }
  return persist(() => api<FileDto>('POST', `/files/${id}/complete`, {}), signal);
}
