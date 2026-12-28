import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, gte, lt, lte, ne, or, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { authCodes } from '../../../shared/infrastructure/database/schema.js';
import { type AuthCode, MAX_CODE_ATTEMPTS, resendCutoff } from '../domain/auth-code.js';
import { AuthCodeRepository } from '../domain/ports.js';

@Injectable()
export class DrizzleAuthCodeRepository extends AuthCodeRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async replace({ flowHash, ...code }: AuthCode): Promise<boolean> {
    const fresh = { ...code, attempts: 0 };
    const rows = await this.db.client
      .insert(authCodes)
      .values({ flowHash, ...fresh })
      .onConflictDoUpdate({
        target: authCodes.flowHash,
        set: fresh,
        setWhere: or(
          ne(authCodes.email, code.email),
          gte(authCodes.attempts, MAX_CODE_ATTEMPTS),
          lte(authCodes.expiresAt, resendCutoff()),
        ),
      })
      .returning({ flowHash: authCodes.flowHash });
    return rows.length > 0;
  }

  async attempt(flowHash: string, email: string): Promise<string | null> {
    const [row] = await this.db.client
      .update(authCodes)
      .set({ attempts: sql`${authCodes.attempts} + 1` })
      .where(
        and(
          eq(authCodes.flowHash, flowHash),
          eq(authCodes.email, email),
          gt(authCodes.expiresAt, new Date()),
          lt(authCodes.attempts, MAX_CODE_ATTEMPTS),
        ),
      )
      .returning({ codeHash: authCodes.codeHash });
    return row?.codeHash ?? null;
  }

  async consume(flowHash: string, codeHash: string): Promise<boolean> {
    const rows = await this.db.client
      .delete(authCodes)
      .where(and(eq(authCodes.flowHash, flowHash), eq(authCodes.codeHash, codeHash)))
      .returning({ flowHash: authCodes.flowHash });
    return rows.length > 0;
  }
}
