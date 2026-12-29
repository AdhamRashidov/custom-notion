import { z } from 'zod';
import type { DateValue } from './database.js';
import type { PageDto } from './page.js';

/** `assigned`: Person ustuniga qo'shildi; `reminder`: sana eslatmasi. */
export const NOTIFICATION_KINDS = ['assigned', 'reminder'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Bitta ro'yxatda ko'rsatiladigan xabarlar soni. */
export const NOTIFICATIONS_LIMIT = 100;
export const notificationFilterSchema = z.enum(['all', 'unread', 'archived']);
export type NotificationFilter = z.infer<typeof notificationFilterSchema>;

export const updateNotificationSchema = z
  .object({ read: z.boolean().optional(), archived: z.boolean().optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Nothing to update');
export type UpdateNotificationInput = z.infer<typeof updateNotificationSchema>;

export type NotificationDto = {
  id: string;
  kind: NotificationKind;
  page: Pick<PageDto, 'id' | 'workspaceId' | 'title' | 'icon' | 'kind'>;
  /** Kim qilgani; eslatmada null */
  actor: { id: string; name: string } | null;
  propertyName: string;
  date: DateValue | null;
  readAt: string | null;
  archivedAt: string | null;
  createdAt: string;
};
