import {
  ACTIVE_USER_HEADER,
  type ApiFailure,
  type ApiResponse,
  type ErrorCode,
} from '@nova/shared';

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor({ code, message }: ApiFailure['error']) {
    super(message);
    this.code = code;
  }
}

export const isForbidden = (error: unknown) =>
  error instanceof ApiError && error.code === 'FORBIDDEN';

/** Amalning o'zi mumkin emas, qayta urinish yordam bermaydi. */
export const isDenied = (error: unknown) =>
  error instanceof ApiError && ['FORBIDDEN', 'NOT_FOUND', 'RULE_VIOLATION'].includes(error.code);

export const OFFLINE: ApiFailure['error'] = {
  code: 'INTERNAL',
  message: "Can't reach the server. Check your connection and try again.",
};

/** Brauzer yo'ldagi `keepalive` so'rovlari jami shundan oshsa yangisini umuman yubormaydi. */
const KEEPALIVE_MAX_BYTES = 60_000;
let keepaliveBytes = 0;

let activeUserId: string | null = null;

/**
 * Oyna shu hisobga bog'lanadi: boshqa oynada hisob almashtirilsa ham bu yerdagi yozuvlar o'z
 * egasining nomidan ketadi.
 */
export function bindToUser(userId: string): void {
  activeUserId = userId;
}

/** Havola orqali kirgan odamda null. */
export const boundUser = () => activeUserId;

export const isTemporary = (error: unknown) =>
  error instanceof ApiError && ['INTERNAL', 'UNAVAILABLE', 'RATE_LIMITED'].includes(error.code);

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
      headers: {
        ...(json !== undefined && { 'Content-Type': 'application/json' }),
        ...(activeUserId && { [ACTIVE_USER_HEADER]: activeUserId }),
      },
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
