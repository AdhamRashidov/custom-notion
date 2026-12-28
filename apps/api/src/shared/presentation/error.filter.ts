import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ApiFailure, ErrorCode } from '@nova/shared';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { DomainError } from '../domain/domain-error.js';
import { describeError, isTemporary } from '../database-error.js';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION: 422,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RULE_VIOLATION: 400,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};

const MAX_REPORTED_FIELDS = 20;

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.describe(error);
    res.status(status).json({ success: false, error: body } satisfies ApiFailure);
  }

  private describe(error: unknown): { status: number; body: ApiFailure['error'] } {
    if (error instanceof DomainError) {
      return { status: STATUS[error.code], body: { code: error.code, message: error.message } };
    }
    if (error instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const issue of error.issues.slice(0, MAX_REPORTED_FIELDS))
        fields[issue.path.join('.')] ??= issue.message;
      const message = error.issues[0]?.message ?? 'Invalid input';
      return { status: STATUS.VALIDATION, body: { code: 'VALIDATION', message, fields } };
    }
    // Nest'ning o'z xatolari: mavjud bo'lmagan yo'l, buzuq JSON va h.k.
    if (error instanceof HttpException && error.getStatus() < 500) {
      const status = error.getStatus();
      const code = status === 404 ? 'NOT_FOUND' : 'RULE_VIOLATION';
      const message = status === 413 ? 'This is too large to save' : error.message;
      return { status, body: { code, message } };
    }
    this.logger.error(describeError(error));
    if (isTemporary(error)) {
      const message = 'The service is busy. Please try again in a moment';
      return { status: STATUS.UNAVAILABLE, body: { code: 'UNAVAILABLE', message } };
    }
    return { status: STATUS.INTERNAL, body: { code: 'INTERNAL', message: 'Something went wrong' } };
  }
}
