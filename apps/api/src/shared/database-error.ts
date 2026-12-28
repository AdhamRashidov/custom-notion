import { DrizzleQueryError } from 'drizzle-orm/errors';

/** Birozdan keyin qayta urinilsa o'tib ketadigan holatlar (Postgres va Node xato kodlari). */
const TEMPORARY_CODES = new Set([
  '55P03', // lock_timeout
  '57014', // statement_timeout
  '25P03', // idle_in_transaction_session_timeout
  '40P01', // deadlock
  '53300', // ulanishlar soni tugagan
  '57P01', // server to'xtatilmoqda yoki ulanish uzildi
  '57P02',
  '57P03',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
]);
/** pg va pg-pool ulanish xatolariga kod bermaydi. */
const CONNECTION_LOST =
  /^(timeout exceeded when trying to connect|Connection terminated|Client has encountered a connection error)/;

export function isTemporary(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if ('code' in error && TEMPORARY_CODES.has(String(error.code))) return true;
  return CONNECTION_LOST.test(error.message) || isTemporary(error.cause);
}

/** Log uchun matn. Drizzle xabari so'rov parametrlarini (parol xeshi, email) ham o'z ichiga oladi. */
export function describeError(error: unknown): string {
  if (error instanceof DrizzleQueryError) {
    return `Failed query: ${error.query}\n${describeError(error.cause)}`;
  }
  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}
