import type { RateLimit } from '../domain/rate-limit.js';

export abstract class RateLimiter {
  /** Kvotalardan biriga `amount` sig'masa RateLimitedError tashlaydi. */
  abstract consume(limit: RateLimit, amount?: number): Promise<void>;
  /** Hisobga olinmasligi kerak bo'lgan bitta urinishni qaytaradi. */
  abstract refund(limit: RateLimit): Promise<void>;
}
