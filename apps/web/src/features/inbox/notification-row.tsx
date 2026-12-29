import type { NotificationDto, UpdateNotificationInput } from '@nova/shared';
import { AlarmClock, Archive, ArchiveRestore, Mail, MailOpen } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/features/database/dates';
import { PersonAvatar } from '@/features/live/person-avatar';
import { PageIcon } from '@/features/pages/page-icon';
import { pageTitle } from '@/features/pages/page-tree';
import { pageHref } from '@/lib/routes';
import { relativeTime } from './relative-time';

type Props = {
  notification: NotificationDto;
  now: Date;
  onOpen: () => void;
  onUpdate: (changes: UpdateNotificationInput) => void;
};

function describe({ kind, actor, propertyName, date }: NotificationDto): string {
  if (kind === 'assigned') return `${actor?.name ?? 'Someone'} assigned you in ${propertyName}`;
  return `Reminder: ${propertyName}${date ? ` ${formatDate(date)}` : ''}`;
}

export function NotificationRow({ notification, now, onOpen, onUpdate }: Props) {
  const { page, actor, readAt, archivedAt, createdAt } = notification;
  const ReadIcon = readAt ? Mail : MailOpen;
  const ArchiveIcon = archivedAt ? ArchiveRestore : Archive;
  return (
    <li className="group/item hover:bg-accent relative rounded-md">
      <Link
        href={pageHref(page)}
        className="focus-visible:ring-ring flex gap-2.5 rounded-md py-2.5 pr-3 pl-5 outline-none focus-visible:ring-2"
        onClick={onOpen}
      >
        {!readAt && (
          <span
            role="img"
            aria-label="Unread"
            className="bg-primary absolute top-5 left-1.5 size-2 rounded-full"
          />
        )}
        {actor ? (
          <PersonAvatar
            person={{ userId: actor.id, name: actor.name }}
            className="mt-0.5 size-6 shrink-0 ring-0"
          />
        ) : (
          <span className="bg-secondary mt-0.5 grid size-6 shrink-0 place-items-center rounded-full">
            <AlarmClock className="size-3.5" />
          </span>
        )}
        <span className="min-w-0 flex-1 text-sm">
          <span className="flex gap-2">
            <span className="min-w-0 flex-1 break-words">{describe(notification)}</span>
            <time
              dateTime={createdAt}
              className="text-muted-foreground shrink-0 text-xs leading-5 group-focus-within/item:invisible group-hover/item:invisible"
            >
              {relativeTime(createdAt, now)}
            </time>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 font-medium">
            <PageIcon page={page} />
            <span className="truncate">{pageTitle(page)}</span>
          </span>
        </span>
      </Link>
      <div className="bg-popover absolute top-1.5 right-2 flex rounded-md border opacity-0 group-focus-within/item:opacity-100 group-hover/item:opacity-100 [@media(hover:none)]:top-auto [@media(hover:none)]:bottom-1.5 [@media(hover:none)]:opacity-100">
        <Button
          variant="ghost"
          size="icon-sm"
          title={readAt ? 'Mark as unread' : 'Mark as read'}
          aria-label={readAt ? 'Mark as unread' : 'Mark as read'}
          onClick={() => onUpdate({ read: !readAt })}
        >
          <ReadIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          title={archivedAt ? 'Unarchive' : 'Archive'}
          aria-label={archivedAt ? 'Unarchive' : 'Archive'}
          onClick={() => onUpdate({ archived: !archivedAt })}
        >
          <ArchiveIcon />
        </Button>
      </div>
    </li>
  );
}
