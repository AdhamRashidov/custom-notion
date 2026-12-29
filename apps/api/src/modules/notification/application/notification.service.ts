import { Inject, Injectable } from '@nestjs/common';
import {
  NOTIFICATIONS_LIMIT,
  type NotificationDto,
  type NotificationFilter,
  type UpdateNotificationInput,
} from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { NotFoundError } from '../../../shared/domain/domain-error.js';
import { PagePeopleService } from '../../page/application/page-people.service.js';
import { PageService } from '../../page/application/page.service.js';
import { type NewNotification, NotificationRepository } from '../domain/notification.repository.js';

/** Ketma-ket olib-qo'yilgan odamga shu vaqt ichida ikkinchi xabar bormaydi. */
const REPEAT_AFTER_MS = 10 * 60_000;

type About = Pick<NewNotification, 'pageId' | 'propertyName'> & { userIds: string[] };

/** Inbox. Xabarni faqat sahifani hozir ocha oladigan odam oladi va ko'radi. */
@Injectable()
export class NotificationService {
  constructor(
    @Inject(NotificationRepository) private readonly notifications: NotificationRepository,
    @Inject(PageService) private readonly pages: PageService,
    @Inject(PagePeopleService) private readonly people: PagePeopleService,
    @Inject(Changes) private readonly changes: Changes,
  ) {}

  async assigned({ userIds, ...about }: About & { actorId: string }): Promise<void> {
    if (userIds.length === 0) return;
    const since = new Date(Date.now() - REPEAT_AFTER_MS);
    const known = await this.notifications.alreadyAssigned(about, since);
    const fresh = userIds.filter((id) => !known.has(id));
    await this.send({ ...about, kind: 'assigned', date: null }, fresh);
  }

  /** Nechta odamga yetgani. */
  reminded({ userIds, ...about }: About & Pick<NewNotification, 'date'>): Promise<number> {
    return this.send({ ...about, kind: 'reminder', actorId: null }, userIds);
  }

  async list(
    workspaceId: string,
    userId: string,
    filter: NotificationFilter,
  ): Promise<NotificationDto[]> {
    const pages = new Map((await this.pages.list(workspaceId, userId)).map((p) => [p.id, p]));
    const found = await this.notifications.list({
      userId,
      workspaceId,
      filter,
      pageIds: [...pages.keys()],
      limit: NOTIFICATIONS_LIMIT,
    });
    return found.map(({ pageId, ...notification }) => {
      const { id, title, icon, kind } = pages.get(pageId)!;
      return { ...notification, page: { id, workspaceId, title, icon, kind } };
    });
  }

  async update(id: string, userId: string, changes: UpdateNotificationInput): Promise<void> {
    if (!(await this.notifications.update(id, userId, changes))) {
      throw new NotFoundError('Notification not found');
    }
    this.changes.publish({ notified: userId });
  }

  async readAll(workspaceId: string, userId: string): Promise<void> {
    await this.notifications.readAll({ workspaceId, userId });
    this.changes.publish({ notified: userId });
  }

  async archiveRead(workspaceId: string, userId: string): Promise<void> {
    await this.notifications.archiveRead({ workspaceId, userId });
    this.changes.publish({ notified: userId });
  }

  private async send(
    about: Omit<NewNotification, 'userId' | 'workspaceId'>,
    userIds: string[],
  ): Promise<number> {
    if (userIds.length === 0) return 0;
    const { workspaceId, userIds: allowed } = await this.people.whoCanOpen(about.pageId, userIds);
    await this.notifications.add(allowed.map((userId) => ({ ...about, workspaceId, userId })));
    for (const notified of allowed) this.changes.publish({ notified });
    return allowed.length;
  }
}
