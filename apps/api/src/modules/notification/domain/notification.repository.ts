import type {
  DateValue,
  NotificationDto,
  NotificationFilter,
  NotificationKind,
  UpdateNotificationInput,
} from '@nova/shared';

export type NewNotification = {
  userId: string;
  workspaceId: string;
  pageId: string;
  kind: NotificationKind;
  actorId: string | null;
  propertyName: string;
  date: DateValue | null;
};
export type StoredNotification = Omit<NotificationDto, 'page'> & { pageId: string };
export type Inbox = { userId: string; workspaceId: string };
export type Listing = Inbox & {
  filter: NotificationFilter;
  /** Odam hozir ocha oladigan sahifalar: qolganlari haqidagi xabar ko'rinmaydi */
  pageIds: string[];
  limit: number;
};

export abstract class NotificationRepository {
  abstract add(notifications: NewNotification[]): Promise<void>;
  /** Shu ustun haqida o'qilmagan yoki `since` dan keyin kelgan "assigned" xabari bor odamlar. */
  abstract alreadyAssigned(
    about: Pick<NewNotification, 'pageId' | 'propertyName'>,
    since: Date,
  ): Promise<Set<string>>;
  /** Yangisi birinchi. */
  abstract list(listing: Listing): Promise<StoredNotification[]>;
  /** Faqat o'ziniki; topilmasa false. */
  abstract update(id: string, userId: string, changes: UpdateNotificationInput): Promise<boolean>;
  abstract readAll(inbox: Inbox): Promise<void>;
  abstract archiveRead(inbox: Inbox): Promise<void>;
}
