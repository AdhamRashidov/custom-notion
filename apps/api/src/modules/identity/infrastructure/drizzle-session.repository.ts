import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { sessions, users } from '../../../shared/infrastructure/database/schema.js';
import { SessionRepository } from '../domain/ports.js';
import type { Session } from '../domain/session.js';
import type { User } from '../domain/user.js';

@Injectable()
export class DrizzleSessionRepository extends SessionRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async add(session: Session): Promise<void> {
    await this.db.client.insert(sessions).values(session);
  }

  async find(tokenHash: string): Promise<{ session: Session; user: User } | null> {
    const [row] = await this.db.client
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())));
    return row ?? null;
  }

  async findById(id: string): Promise<Session | null> {
    const [row] = await this.db.client.select().from(sessions).where(eq(sessions.id, id));
    return row ?? null;
  }

  listActive(userId: string): Promise<Session[]> {
    return this.db.client
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.lastActiveAt));
  }

  async touch(id: string): Promise<void> {
    await this.db.client
      .update(sessions)
      .set({ lastActiveAt: new Date() })
      .where(eq(sessions.id, id));
  }

  async remove(id: string, userId: string): Promise<void> {
    await this.db.client
      .delete(sessions)
      .where(and(eq(sessions.id, id), eq(sessions.userId, userId)));
  }

  async removeOthers(userId: string, keepId: string): Promise<void> {
    await this.db.client
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.id, keepId)));
  }
}
