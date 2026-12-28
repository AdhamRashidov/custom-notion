import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, lt, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { authCodes } from '../../../shared/infrastructure/database/schema.js';
import { type AuthCode, MAX_CODE_ATTEMPTS } from '../domain/auth-code.js';
import { AuthCodeRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleAuthCodeRepository extends AuthCodeRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async replace({ email, codeHash, expiresAt }: AuthCode): Promise<void> {
    const fresh = { codeHash, expiresAt, attempts: 0 };
    await this.db.client
      .insert(authCodes)
      .values({ email, ...fresh })
      .onConflictDoUpdate({ target: authCodes.email, set: fresh });
  }

  async attempt(email: string): Promise<string | null> {
    const [row] = await this.db.client
      .update(authCodes)
      .set({ attempts: sql`${authCodes.attempts} + 1` })
      .where(
        and(
          eq(authCodes.email, email),
          gt(authCodes.expiresAt, new Date()),
          lt(authCodes.attempts, MAX_CODE_ATTEMPTS),
        ),
      )
      .returning({ codeHash: authCodes.codeHash });
    return row?.codeHash ?? null;
  }

  async consume(email: string, codeHash: string): Promise<boolean> {
    const rows = await this.db.client
      .delete(authCodes)
      .where(and(eq(authCodes.email, email), eq(authCodes.codeHash, codeHash)))
      .returning({ email: authCodes.email });
    return rows.length > 0;
  }
}
