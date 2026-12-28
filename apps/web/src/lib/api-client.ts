import type { ApiFailure, ApiResponse, ErrorCode } from '@nova/shared';

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor({ code, message }: ApiFailure['error']) {
    super(message);
    this.code = code;
  }
}

const OFFLINE: ApiFailure['error'] = {
  code: 'INTERNAL',
  message: "Can't reach the server. Check your connection and try again.",
};

/** Brauzer yo'ldagi `keepalive` so'rovlari jami shundan oshsa yangisini umuman yubormaydi. */
const KEEPALIVE_MAX_BYTES = 60_000;
let keepaliveBytes = 0;

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let payload: ApiResponse<T>;
  const json = body === undefined ? undefined : JSON.stringify(body);
  const size = new Blob([json ?? '']).size;
  const keepalive = method !== 'GET' && keepaliveBytes + size < KEEPALIVE_MAX_BYTES;
  const reserved = keepalive ? size : 0;
  keepaliveBytes += reserved;
  try {
    const res = await fetch(`/api/v1${path}`, {
      method,
      // Sahifa yopilayotganda yuborilgan oxirgi saqlash so'rovi ham yetib boradi
      keepalive,
      headers: json === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: json,
    });
    payload = (await res.json()) as ApiResponse<T>;
  } catch (cause) {
    throw Object.assign(new ApiError(OFFLINE), { cause });
  } finally {
    keepaliveBytes -= reserved;
  }
  if (!payload.success) throw new ApiError(payload.error);
  return payload.data;
}
