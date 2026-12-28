import type { RateLimit } from '../domain/rate-limit.js';

export abstract class RateLimiter {
  /** Kvotalardan biri tugagan bo'lsa RateLimitedError tashlaydi. */
  abstract consume(limit: RateLimit): Promise<void>;
  /** Hisobga olinmasligi kerak bo'lgan bitta urinishni qaytaradi. */
  abstract refund(limit: RateLimit): Promise<void>;
}
