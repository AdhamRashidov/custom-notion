import { Inject, Injectable } from '@nestjs/common';
import type { Property, RowValues } from '@nova/shared';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';
import { NotificationService } from '../../notification/application/notification.service.js';
import { PagePeopleService } from '../../page/application/page-people.service.js';
import { addedPeople, reminderChanges, type WrittenValues } from '../domain/cell-effects.js';
import { ReminderRepository } from '../domain/reminder.repository.js';

export type CellWrite = {
  rowId: string;
  properties: Property[];
  before: RowValues;
  values: WrittenValues;
  userId: string;
};

/** Katak yozilishining oqibatlari: biriktirilgan odamga xabar va sana eslatmasi. O'sha tranzaksiyada. */
@Injectable()
export class CellEffectsService {
  constructor(
    @Inject(PagePeopleService) private readonly people: PagePeopleService,
    @Inject(ReminderRepository) private readonly reminders: ReminderRepository,
    @Inject(NotificationService) private readonly notifications: NotificationService,
  ) {}

  /** Workspace'dan ketgan odam katakda qolaveradi, lekin qayta biriktirib bo'lmaydi. */
  async assertAssignable(write: CellWrite): Promise<void> {
    if ((await this.strangers(write)).size > 0) {
      throw new RuleViolationError('Only people with access to this workspace can be added');
    }
  }

  /** Yangi qator filtrdagi yoki guruhdagi odam bilan ochiladi: u ketgan bo'lsa qator usiz yaratiladi. */
  async withoutStrangers(write: CellWrite): Promise<CellWrite> {
    const strangers = await this.strangers(write);
    if (strangers.size === 0) return write;
    const isPerson = (id: string) =>
      write.properties.some((p) => p.id === id && p.type === 'person');
    const values = Object.entries(write.values).map(([id, value]) => [
      id,
      isPerson(id) && Array.isArray(value) ? value.filter((v) => !strangers.has(v)) : value,
    ]);
    return { ...write, values: Object.fromEntries(values) as WrittenValues };
  }

  async apply({ rowId, properties, before, values, userId }: CellWrite): Promise<void> {
    for (const change of reminderChanges(properties, values)) {
      await this.reminders.save(rowId, change, userId, new Date());
    }
    for (const { property, userIds } of addedPeople(properties, before, values)) {
      await this.notifications.assigned({
        pageId: rowId,
        propertyName: property.name,
        actorId: userId,
        userIds: userIds.filter((id) => id !== userId),
      });
    }
  }

  private async strangers({ rowId, properties, before, values }: CellWrite): Promise<Set<string>> {
    const added = addedPeople(properties, before, values).flatMap(({ userIds }) => userIds);
    if (added.length === 0) return new Set();
    const known = await this.people.assignableIds(rowId);
    return new Set(added.filter((id) => !known.has(id)));
  }
}
