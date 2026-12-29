import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { pages, reminders } from '../../../shared/infrastructure/database/schema.js';
import type { ReminderChange } from '../domain/cell-effects.js';
import {
  type DueReminder,
  type ReminderKey,
  ReminderRepository,
} from '../domain/reminder.repository.js';

const isDue = (now: Date) => and(isNull(reminders.sentAt), lte(reminders.remindAt, now));
const isKey = ({ pageId, propertyId }: ReminderKey) =>
  and(eq(reminders.pageId, pageId), eq(reminders.propertyId, propertyId));

@Injectable()
export class DrizzleReminderRepository extends ReminderRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async save(
    pageId: string,
    { propertyId, remindAt }: ReminderChange,
    setBy: string,
    now: Date,
  ): Promise<void> {
    if (!remindAt) {
      await this.db.client.delete(reminders).where(isKey({ pageId, propertyId }));
      return;
    }
    const fresh = { remindAt, setBy, sentAt: remindAt <= now ? now : null };
    await this.db.client
      .insert(reminders)
      .values({ pageId, propertyId, ...fresh })
      .onConflictDoUpdate({
        target: [reminders.pageId, reminders.propertyId],
        set: fresh,
        setWhere: sql`${reminders.remindAt} <> excluded.remind_at`,
      });
  }

  async removeColumn(databaseId: string, propertyId: string): Promise<void> {
    const rows = this.db.client
      .select({ id: pages.id })
      .from(pages)
      .where(eq(pages.parentId, databaseId));
    await this.db.client
      .delete(reminders)
      .where(and(eq(reminders.propertyId, propertyId), inArray(reminders.pageId, rows)));
  }

  due(now: Date, limit: number): Promise<ReminderKey[]> {
    return this.db.client
      .select({ pageId: reminders.pageId, propertyId: reminders.propertyId })
      .from(reminders)
      .innerJoin(pages, eq(pages.id, reminders.pageId))
      .where(and(isDue(now), isNull(pages.trashedAt)))
      .orderBy(asc(reminders.remindAt))
      .limit(limit);
  }

  async take(key: ReminderKey, now: Date): Promise<DueReminder | null> {
    // Avval sahifa: uni butunlay o'chirayotgan tranzaksiya bilan bir-birini kutib qolmaslik uchun
    const [page] = await this.db.client
      .select({ databaseId: pages.parentId })
      .from(pages)
      .where(and(eq(pages.id, key.pageId), isNull(pages.trashedAt)))
      .for('key share', { skipLocked: true });
    if (!page) return null;
    const [reminder] = await this.db.client
      .select()
      .from(reminders)
      .where(and(isKey(key), isDue(now)))
      .for('update', { skipLocked: true });
    if (!reminder) return null;
    await this.db.client.update(reminders).set({ sentAt: now }).where(isKey(key));
    return { ...reminder, ...page };
  }
}
