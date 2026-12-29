import { Inject, Injectable } from '@nestjs/common';
import type { UpdateNotificationInput } from '@nova/shared';
import { and, desc, eq, gt, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import { Database } from '../../../shared/infrastructure/database/database.js';
import { notifications, users } from '../../../shared/infrastructure/database/schema.js';
import {
  type Inbox,
  type Listing,
  type NewNotification,
  NotificationRepository,
  type StoredNotification,
} from '../domain/notification.repository.js';

const FILTERS = {
  all: isNull(notifications.archivedAt),
  unread: and(isNull(notifications.archivedAt), isNull(notifications.readAt)),
  archived: isNotNull(notifications.archivedAt),
};

const inInbox = ({ workspaceId, userId }: Inbox) =>
  and(eq(notifications.userId, userId), eq(notifications.workspaceId, workspaceId));

@Injectable()
export class DrizzleNotificationRepository extends NotificationRepository {
  constructor(@Inject(Database) private readonly db: Database) {
    super();
  }

  async add(added: NewNotification[]): Promise<void> {
    if (added.length > 0) await this.db.client.insert(notifications).values(added);
  }

  async alreadyAssigned(
    { pageId, propertyName }: Pick<NewNotification, 'pageId' | 'propertyName'>,
    since: Date,
  ): Promise<Set<string>> {
    const rows = await this.db.client
      .select({ userId: notifications.userId })
      .from(notifications)
      .where(
        and(
          eq(notifications.pageId, pageId),
          eq(notifications.kind, 'assigned'),
          eq(notifications.propertyName, propertyName),
          or(FILTERS.unread, gt(notifications.createdAt, since)),
        ),
      );
    return new Set(rows.map((row) => row.userId));
  }

  async list({ filter, pageIds, limit, ...inbox }: Listing): Promise<StoredNotification[]> {
    if (pageIds.length === 0) return [];
    const rows = await this.db.client
      .select({ notification: notifications, actor: { id: users.id, name: users.name } })
      .from(notifications)
      .leftJoin(users, eq(users.id, notifications.actorId))
      .where(and(inInbox(inbox), inArray(notifications.pageId, pageIds), FILTERS[filter]))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit);
    return rows.map(({ notification: n, actor }) => ({
      id: n.id,
      kind: n.kind,
      pageId: n.pageId,
      actor,
      propertyName: n.propertyName,
      date: n.date,
      readAt: n.readAt?.toISOString() ?? null,
      archivedAt: n.archivedAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    }));
  }

  async update(
    id: string,
    userId: string,
    { read, archived }: UpdateNotificationInput,
  ): Promise<boolean> {
    const stamp = (isSet: boolean | undefined) =>
      isSet === undefined ? undefined : isSet ? new Date() : null;
    const updated = await this.db.client
      .update(notifications)
      .set({ readAt: stamp(read), archivedAt: stamp(archived) })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning({ id: notifications.id });
    return updated.length > 0;
  }

  async readAll(inbox: Inbox): Promise<void> {
    await this.db.client
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(inInbox(inbox), FILTERS.unread));
  }

  async archiveRead(inbox: Inbox): Promise<void> {
    await this.db.client
      .update(notifications)
      .set({ archivedAt: new Date() })
      .where(and(inInbox(inbox), FILTERS.all, isNotNull(notifications.readAt)));
  }
}
