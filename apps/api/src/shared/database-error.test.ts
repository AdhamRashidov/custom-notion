import { DrizzleQueryError } from 'drizzle-orm/errors';
import { expect, it } from 'vitest';
import { describeError, isTemporary } from './database-error.js';

const failed = (cause: Error) => new DrizzleQueryError('update users', ['secret-hash'], cause);

it("log matnida so'rov va sabab bor, parametrlar yo'q", () => {
  const text = describeError(failed(new Error('boom')));
  expect(text).toContain('update users');
  expect(text).toContain('boom');
  expect(text).not.toContain('secret-hash');
});

it('kutish va ulanish xatolari vaqtinchalik, qolganlari emas', () => {
  const withCode = (code: string) => Object.assign(new Error('x'), { code });
  expect(isTemporary(failed(withCode('55P03')))).toBe(true);
  expect(isTemporary(failed(withCode('57014')))).toBe(true);
  expect(isTemporary(new Error('timeout exceeded when trying to connect'))).toBe(true);
  expect(isTemporary(failed(withCode('23505')))).toBe(false);
  expect(isTemporary('x')).toBe(false);
});
