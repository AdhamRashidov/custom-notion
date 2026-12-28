import type { ApiFailure, ApiResponse, ErrorCode } from '@nova/shared';

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly fields: Record<string, string>;

  constructor({ code, message, fields }: ApiFailure['error']) {
    super(message);
    this.code = code;
    this.fields = fields ?? {};
  }
}

const OFFLINE: ApiFailure['error'] = {
  code: 'INTERNAL',
  message: "Can't reach the server. Check your connection and try again.",
};

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  let payload: ApiResponse<T>;
  try {
    const res = await fetch(`/api/v1${path}`, {
      method,
      // Sahifa yopilayotganda yuborilgan oxirgi saqlash so'rovi ham yetib boradi
      keepalive: method !== 'GET',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    payload = (await res.json()) as ApiResponse<T>;
  } catch (cause) {
    throw Object.assign(new ApiError(OFFLINE), { cause });
  }
  if (!payload.success) throw new ApiError(payload.error);
  return payload.data;
}
