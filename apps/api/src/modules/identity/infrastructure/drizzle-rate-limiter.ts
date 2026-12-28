import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { rateLimits } from '../../../shared/infrastructure/database/schema.js';
import { RateLimiter } from '../domain/ports.js';

/** Hisoblagich bazada: API bir nechta nusxada ishlasa ham limit umumiy. */
@Injectable()
export class DrizzleRateLimiter extends RateLimiter {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async consume(key: string, limit: number, windowMs: number): Promise<boolean> {
    const now = new Date();
    const resetsAt = new Date(now.getTime() + windowMs);
    const expired = sql`${rateLimits.resetsAt} <= ${now.toISOString()}::timestamptz`;
    const [row] = await this.db.client
      .insert(rateLimits)
      .values({ key, count: 1, resetsAt })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
          resetsAt: sql`case when ${expired} then excluded.resets_at else ${rateLimits.resetsAt} end`,
        },
      })
      .returning({ count: rateLimits.count });
    return row !== undefined && row.count <= limit;
  }

  async reset(key: string): Promise<void> {
    await this.db.client.delete(rateLimits).where(eq(rateLimits.key, key));
  }
}
