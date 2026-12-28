/** API javobining yagona formati: web va api shu tipga tayanadi. */
export type ApiSuccess<T> = { success: true; data: T };

export type ErrorCode =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RULE_VIOLATION'
  | 'RATE_LIMITED'
  /** Vaqtinchalik: birozdan keyin qayta urinish mumkin */
  | 'UNAVAILABLE'
  | 'INTERNAL';

export type ApiFailure = {
  success: false;
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export const SESSION_COOKIE = 'nova_session';
