import { Inject, Injectable, Logger } from '@nestjs/common';
import { UnitOfWork } from '../../../shared/application/unit-of-work.js';
import { describeError } from '../../../shared/database-error.js';
import { NotificationService } from '../../notification/application/notification.service.js';
import { assignedPeople, dateToRemind } from '../domain/cell-effects.js';
import { type ReminderKey, ReminderRepository } from '../domain/reminder.repository.js';
import { TableRepository } from '../domain/table.repository.js';

const BATCH = 100;

@Injectable()
export class ReminderService {
  private readonly logger = new Logger(ReminderService.name);

  constructor(
    @Inject(ReminderRepository) private readonly reminders: ReminderRepository,
    @Inject(TableRepository) private readonly tables: TableRepository,
    @Inject(NotificationService) private readonly notifications: NotificationService,
    @Inject(UnitOfWork) private readonly uow: UnitOfWork,
  ) {}

  /** Vaqti kelganlarini yuboradi. Har biri alohida tranzaksiyada: bittasining xatosi qolganini to'xtatmaydi. */
  async sendDue(now = new Date()): Promise<void> {
    for (const key of await this.reminders.due(now, BATCH)) {
      try {
        await this.uow.run(() => this.send(key, now));
      } catch (error) {
        this.logger.error(`Eslatma yuborilmadi (${key.pageId}): ${describeError(error)}`);
      }
    }
  }

  /** Biriktirilgan odamlarga; ular bo'lmasa yoki sahifani ocholmasa, eslatmani qo'ygan odamga. */
  private async send(key: ReminderKey, now: Date): Promise<void> {
    const reminder = await this.reminders.take(key, now);
    if (!reminder?.databaseId) return;
    const { pageId, databaseId, setBy } = reminder;
    const { properties } = (await this.tables.find(databaseId)).snapshot;
    const values = await this.tables.row(pageId);
    const property = properties.find((p) => p.id === key.propertyId);
    const date = dateToRemind(property, values, reminder.remindAt);
    if (!property || !date) return;
    const about = { pageId, propertyName: property.name, date };
    const sent = await this.notifications.reminded({
      ...about,
      userIds: assignedPeople(properties, values),
    });
    if (sent === 0 && setBy) await this.notifications.reminded({ ...about, userIds: [setBy] });
  }
}
