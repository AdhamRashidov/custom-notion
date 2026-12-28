import { Inject, Injectable } from '@nestjs/common';
import { inArray, lte, or, sql } from 'drizzle-orm';
import { RateLimitedError } from '../domain/domain-error.js';
import { Database } from './database/database.js';
import { rateLimits } from './database/schema.js';
import { RateLimiter } from '../application/rate-limiter.js';
import type { Quota, RateLimit } from '../domain/rate-limit.js';

/** Hisoblagich bazada: API bir nechta nusxada ishlasa ham limit umumiy. */
@Injectable()
export class DrizzleRateLimiter extends RateLimiter {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async consume({ quotas, message }: RateLimit, amount = 1): Promise<void> {
    for (const quota of quotas) {
      if (!(await this.take(quota, amount))) throw new RateLimitedError(message);
    }
  }

  async refund({ quotas }: RateLimit): Promise<void> {
    const keys = quotas.map((quota) => quota.key);
    await this.db.client
      .update(rateLimits)
      .set({ count: sql`greatest(${rateLimits.count} - 1, 0)` })
      .where(inArray(rateLimits.key, keys));
  }

  /** Rad etilgan urinish hisoblagichni oshirmaydi, aks holda refund joy bo'shatmas edi. */
  private async take({ key, limit, windowMs }: Quota, amount: number): Promise<boolean> {
    const now = new Date();
    const resetsAt = new Date(now.getTime() + windowMs);
    const expired = lte(rateLimits.resetsAt, now);
    const rows = await this.db.client
      .insert(rateLimits)
      .values({ key, count: amount, resetsAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then ${amount}::int else ${rateLimits.count} + ${amount}::int end`,
          resetsAt: sql`case when ${expired} then excluded.resets_at else ${rateLimits.resetsAt} end`,
        },
        setWhere: or(expired, lte(rateLimits.count, limit - amount)),
      })
      .returning({ key: rateLimits.key });
    return rows.length > 0;
  }
}
