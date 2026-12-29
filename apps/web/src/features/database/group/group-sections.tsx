'use client';

import type { Property } from '@nova/shared';
import { ArrowDown, EyeOff, MoreHorizontal, Plus, Triangle } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from '../database-context';
import type { LayoutProps } from '../layouts';
import { useLimit } from '../use-limit';
import { type Group, type Groups, valuesInGroup } from './group';
import { GroupLabel } from './group-label';
import { GroupMenu } from './group-menu';
import { useCollapsedGroups } from './use-groups';

const GROUPS_AT_ONCE = 20;
const FOOTER = 'text-muted-foreground self-start text-sm font-normal';

type Props = {
  groups: Groups;
  /** Bo'lmasa ko'rinish guruhlanmagan: sarlavhasiz bitta bo'lim */
  property?: Property;
  onAddRow: LayoutProps['onAddRow'];
  isOver: (group: string) => boolean;
  className?: string;
  children: (group: Group) => ReactNode;
};

/** Table, List va Gallery'dagi ustma-ust, yopiladigan guruhlar. */
export function GroupSections({ groups, property, onAddRow, isOver, className, children }: Props) {
  const { canEdit, openSettings } = useDatabaseContext();
  const { collapsed, toggle } = useCollapsedGroups();
  const { shown, rest, loadMore } = useLimit(groups.shown, GROUPS_AT_ONCE);
  if (!property) return children(groups.shown[0]!);
  return (
    <div className="flex flex-col gap-6">
      {shown.map((group) => {
        const isCollapsed = collapsed.includes(group.key);
        return (
          <section
            key={group.key}
            aria-label={group.label}
            className={cn('rounded-md', isOver(group.key) && 'bg-primary/5')}
          >
            <GroupHeader
              group={group}
              property={property}
              isCollapsed={isCollapsed}
              onToggle={() => toggle(group.key)}
              onAdd={
                onAddRow &&
                (() => onAddRow({ values: valuesInGroup(property, group), atStart: true }))
              }
              className={className}
            />
            {!isCollapsed && children(group)}
          </section>
        );
      })}
      {rest > 0 && (
        <Button variant="ghost" className={FOOTER} onClick={loadMore}>
          <ArrowDown /> Load more groups ({rest})
        </Button>
      )}
      {shown.length === 0 && onAddRow && (
        <Button variant="ghost" className={FOOTER} onClick={() => onAddRow()}>
          <Plus /> New page
        </Button>
      )}
      {canEdit && groups.hidden.length > 0 && (
        <Button variant="ghost" className={FOOTER} onClick={() => openSettings('group')}>
          <EyeOff /> {groups.hidden.length} hidden {groups.hidden.length === 1 ? 'group' : 'groups'}
        </Button>
      )}
    </div>
  );
}

type HeaderProps = {
  group: Group;
  property: Property;
  isCollapsed: boolean;
  onToggle: () => void;
  onAdd?: () => void;
  className?: string;
};

function GroupHeader({ group, property, isCollapsed, onToggle, onAdd, className }: HeaderProps) {
  const { canEdit } = useDatabaseContext();
  const isAddable = onAdd && !isCollapsed;
  return (
    <div className={cn('group/header sticky left-0 flex h-9 w-fit items-center gap-1', className)}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-expanded={!isCollapsed}
        aria-label={`Toggle ${group.label}`}
        className="aria-expanded:bg-transparent"
        onClick={onToggle}
      >
        <Triangle
          className={cn('size-2.5! fill-current', isCollapsed ? 'rotate-90' : 'rotate-180')}
        />
      </Button>
      <GroupLabel group={group} property={property} />
      <span className="text-muted-foreground flex opacity-0 group-focus-within/header:opacity-100 group-hover/header:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100">
        {canEdit && (
          <GroupMenu group={group}>
            <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${group.label}`}>
              <MoreHorizontal />
            </Button>
          </GroupMenu>
        )}
        {isAddable && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`New page in ${group.label}`}
            onClick={onAdd}
          >
            <Plus />
          </Button>
        )}
      </span>
    </div>
  );
}
