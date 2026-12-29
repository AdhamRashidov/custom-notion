'use client';

import { EyeOff, Hash, Settings2, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { can } from '@/features/pages/page-permissions';
import { useTrashPages } from '@/features/pages/use-pages';
import { useAfterClose } from '@/hooks/use-after-close';
import { useDatabaseContext } from '../database-context';
import type { Group } from './group';

export function GroupMenu({ group, children }: { group: Group; children: ReactNode }) {
  const { view, actions, openSettings } = useDatabaseContext();
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  const trash = useTrashPages();
  const removable = group.rows.map(({ page }) => page).filter((page) => can(page, 'edit'));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent className="w-52" onCloseAutoFocus={onCloseAutoFocus}>
        <DropdownMenuItem onSelect={() => afterClose(() => openSettings('group'))}>
          <Settings2 /> Edit groups
        </DropdownMenuItem>
        {view.layout === 'board' && (
          <DropdownMenuItem
            onSelect={() => actions.configureView({ hideCounts: !view.hideCounts })}
          >
            <Hash /> {view.hideCounts ? 'Show aggregation' : 'Hide aggregation'}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() =>
            actions.configureView({ hiddenGroups: [...view.hiddenGroups, group.key] })
          }
        >
          <EyeOff /> Hide group
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={removable.length === 0}
          onSelect={() => trash(removable)}
        >
          <Trash2 /> Move to Trash
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
