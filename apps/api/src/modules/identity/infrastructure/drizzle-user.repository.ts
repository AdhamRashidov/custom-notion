import { Inject, Injectable } from '@nestjs/common';
import { and, eq, getTableColumns, isNull, type SQL, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { oauthAccounts, users } from '../../../shared/infrastructure/database/schema.js';
import { UserRepository } from '../domain/ports.js';
import type { User } from '../domain/user.js';

@Injectable()
export class DrizzleUserRepository extends UserRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async findOrAdd(user: User): Promise<User> {
    const [added] = await this.db.client
      .insert(users)
      .values(user)
      .onConflictDoNothing()
      .returning();
    const found = added ?? (await this.findByEmail(user.email));
    if (!found) throw new Error('Foydalanuvchi yaratilmadi ham, topilmadi ham');
    return found;
  }

  findById(id: string): Promise<User | null> {
    return this.findWhere(eq(users.id, id));
  }

  async lockById(id: string): Promise<User | null> {
    const [row] = await this.db.client.select().from(users).where(eq(users.id, id)).for('update');
    return row ?? null;
  }

  findByEmail(email: string): Promise<User | null> {
    return this.findWhere(eq(sql`lower(${users.email})`, email.toLowerCase()));
  }

  async findByGoogle(subject: string): Promise<User | null> {
    const [row] = await this.db.client
      .select(getTableColumns(users))
      .from(oauthAccounts)
      .innerJoin(users, eq(users.id, oauthAccounts.userId))
      .where(and(eq(oauthAccounts.provider, 'google'), eq(oauthAccounts.subject, subject)));
    return row ?? null;
  }

  async linkGoogle(userId: string, subject: string): Promise<void> {
    await this.db.client
      .insert(oauthAccounts)
      .values({ provider: 'google', subject, userId })
      .onConflictDoNothing();
  }

  async update(id: string, changes: Partial<Pick<User, 'name' | 'passwordHash'>>): Promise<void> {
    await this.db.client.update(users).set(changes).where(eq(users.id, id));
  }

  async completeOnboarding(user: User): Promise<boolean> {
    const { name, useCase, passwordHash, onboardedAt } = user;
    const rows = await this.db.client
      .update(users)
      .set({ name, useCase, passwordHash, onboardedAt })
      .where(and(eq(users.id, user.id), isNull(users.onboardedAt)))
      .returning({ id: users.id });
    return rows.length > 0;
  }

  private async findWhere(condition: SQL): Promise<User | null> {
    const [row] = await this.db.client.select().from(users).where(condition);
    return row ?? null;
  }
}
