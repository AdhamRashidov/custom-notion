import type { ErrorCode } from '@nova/shared';

/** Biznes xatolari. HTTP statusga faqat presentation qatlamida aylantiriladi. */
export abstract class DomainError extends Error {
  abstract readonly code: ErrorCode;
}

export class NotFoundError extends DomainError {
  readonly code = 'NOT_FOUND';
}
export class ForbiddenError extends DomainError {
  readonly code = 'FORBIDDEN';
}
export class ConflictError extends DomainError {
  readonly code = 'CONFLICT';
}
export class RuleViolationError extends DomainError {
  readonly code = 'RULE_VIOLATION';
}
export class RateLimitedError extends DomainError {
  readonly code = 'RATE_LIMITED';
}
export class UnauthenticatedError extends DomainError {
  readonly code = 'UNAUTHENTICATED';
}
