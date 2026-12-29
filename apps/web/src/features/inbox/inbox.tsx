'use client';

import type { NotificationFilter } from '@nova/shared';
import {
  Archive,
  CheckCheck,
  ChevronsLeft,
  CircleCheck,
  Inbox as InboxIcon,
  ListFilter,
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useIsMobile } from '@/features/sidebar/use-is-mobile';
import { useEveryMinute } from '@/hooks/use-now';
import { NotificationRow } from './notification-row';
import { useInboxActions, useNotifications, useUnreadCount } from './use-inbox';

const BUTTON_ID = 'inbox-button';

type ButtonProps = { workspaceId: string; open: boolean; onClick: () => void };

export function InboxButton({ workspaceId, open, onClick }: ButtonProps) {
  const unread = useUnreadCount(workspaceId);
  return (
    <Button
      id={BUTTON_ID}
      variant="ghost"
      size="icon"
      aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'}
      aria-haspopup="dialog"
      aria-expanded={open}
      className="relative"
      onClick={onClick}
    >
      <InboxIcon className="size-4" />
      {unread && (
        <span className="bg-destructive text-destructive-foreground absolute -top-0.5 -right-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[9px] leading-none font-semibold">
          {unread}
        </span>
      )}
    </Button>
  );
}

const FILTERS: [filter: NotificationFilter, label: string][] = [
  ['all', 'Unread & read'],
  ['unread', 'Unread'],
  ['archived', 'Archived'],
];

type PanelProps = { workspaceId: string; onClose: () => void };

/** Sidebar yonida kontent ustiga chiqadi, telefonda butun ekranda. Tashqarisi bosilsa yopiladi. */
export function InboxPanel({ workspaceId, onClose }: PanelProps) {
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const { data, error, refetch } = useNotifications(workspaceId, filter);
  const { update, markAllRead, archiveRead } = useInboxActions(workspaceId);
  const isMobile = useIsMobile();
  const now = useEveryMinute();

  return (
    <Dialog.Root open modal={false} onOpenChange={onClose}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="bg-popover text-popover-foreground fixed inset-y-0 left-0 z-20 flex w-full flex-col border-r shadow-xl outline-none sm:left-[270px] sm:w-[373px]"
          onFocusOutside={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => {
            // Tugmaning o'zi ochib-yopadi
            const target = event.target as Element;
            if (target.closest(`#${BUTTON_ID}`)) event.preventDefault();
          }}
        >
          <header className="flex h-11 shrink-0 items-center gap-1 pr-2 pl-4">
            <Dialog.Title className="flex-1 text-sm font-semibold">Inbox</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close inbox">
                <ChevronsLeft className="size-4" />
              </Button>
            </Dialog.Close>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Filter notifications">
                  <ListFilter className={filter === 'all' ? '' : 'text-primary'} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Status</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filter}
                  onValueChange={(next) => setFilter(next as NotificationFilter)}
                >
                  {FILTERS.map(([id, label]) => (
                    <DropdownMenuRadioItem key={id} value={id}>
                      {label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={markAllRead}>
                  <CheckCheck /> Mark all as read
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={archiveRead}>
                  <Archive /> Archive all read
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </header>
          <div className="flex-1 overflow-y-auto px-1.5 pb-4">
            {!data && error && <ErrorState error={error} onRetry={() => void refetch()} />}
            {!data && !error && <InboxSkeleton />}
            {data?.length === 0 && (
              <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-2 text-sm">
                <CircleCheck className="size-7 opacity-60" />
                {filter === 'archived' ? 'No archived notifications' : 'You’re all caught up'}
              </div>
            )}
            {data && data.length > 0 && (
              <ul>
                {data.map((notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    now={now}
                    onOpen={() => {
                      if (!notification.readAt) update(notification, { read: true });
                      if (isMobile) onClose();
                    }}
                    onUpdate={(changes) => update(notification, changes)}
                  />
                ))}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function InboxSkeleton() {
  return (
    <div aria-busy className="space-y-4 p-4">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-4/5" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}
