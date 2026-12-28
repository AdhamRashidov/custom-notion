import { Inject, Injectable } from '@nestjs/common';
import { inArray, lt, lte, or, sql } from 'drizzle-orm';
import { RateLimitedError } from '../../../shared/domain/domain-error.js';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { rateLimits } from '../../../shared/infrastructure/database/schema.js';
import { RateLimiter } from '../domain/ports.js';
import type { Quota, RateLimit } from '../domain/rate-limit.js';

/** Hisoblagich bazada: API bir nechta nusxada ishlasa ham limit umumiy. */
@Injectable()
export class DrizzleRateLimiter extends RateLimiter {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async consume({ quotas, message }: RateLimit): Promise<void> {
    for (const quota of quotas) {
      if (!(await this.take(quota))) throw new RateLimitedError(message);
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
  private async take({ key, limit, windowMs }: Quota): Promise<boolean> {
    const now = new Date();
    const resetsAt = new Date(now.getTime() + windowMs);
    const expired = lte(rateLimits.resetsAt, now);
    const rows = await this.db.client
      .insert(rateLimits)
      .values({ key, count: 1, resetsAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          resetsAt: sql`case when ${expired} then excluded.resets_at else ${rateLimits.resetsAt} end`,
        },
        setWhere: or(expired, lt(rateLimits.count, limit)),
      })
      .returning({ key: rateLimits.key });
    return rows.length > 0;
  }
}
