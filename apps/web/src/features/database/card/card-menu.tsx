'use client';

import {
  ArrowDown,
  ArrowUp,
  Copy,
  CornerUpRight,
  Eye,
  Link2,
  type LucideIcon,
  PanelRight,
  Pencil,
  SmilePlus,
  SquareKanban,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { EmojiList } from '@/features/pages/icon-picker';
import { can, canRename } from '@/features/pages/page-permissions';
import { useCanMove } from '@/features/pages/use-can-move';
import { useCanDuplicate } from '@/features/pages/use-can-duplicate';
import { useDuplicatePage, useTrashPage, useUpdatePage } from '@/features/pages/use-pages';
import { copyLink } from '@/lib/copy-link';
import { pageHref } from '@/lib/routes';
import { useDatabaseContext, usePersonName } from '../database-context';
import { formatLocal, toLocalMinute } from '../dates';
import { GroupLabel } from '../group/group-label';
import type { RowMoves } from '../group/use-row-moves';
import { PropertyCell } from '../property-cell';
import { PropertyIcon } from '../property-types';
import type { Row } from '../rows';
import { SubPanel } from '../settings/controls';
import { PropertyVisibility } from '../settings/property-visibility';
import { OPEN_MODE_NAMES } from '../settings/view-options';
import type { OpenRow } from './card-actions';

type Props = {
  row: Row;
  moves?: RowMoves;
  onOpen: OpenRow;
  onMove: () => void;
  onClose: () => void;
};
const SECTIONS = {
  icon: 'Edit icon',
  properties: 'Edit property',
  visibility: 'Property visibility',
  open: 'Open in',
  group: 'Move to group',
} as const;
type Section = keyof typeof SECTIONS;
type Item = [label: string, icon: LucideIcon, run: () => void, isAllowed: boolean];

/** Karta menyusi: qidiruvli amallar, ba'zilari shu oynaning o'zida bo'lim ochadi. */
export function CardMenu({ row, moves, onOpen, onMove, onClose }: Props) {
  const { properties, view, canEdit } = useDatabaseContext();
  const [section, setSection] = useState<Section | null>(null);
  const { edit, save } = useUpdatePage(row.page);
  const trash = useTrashPage();
  const duplicate = useDuplicatePage();
  const canDuplicate = useCanDuplicate(row.page);
  const canMove = useCanMove(row.page);
  const { page } = row;
  const closing = (run: () => void) => () => {
    run();
    onClose();
  };
  const open = (next: Section) => () => setSection(next);

  if (section) {
    return (
      <div className="flex max-h-96 flex-col gap-1 overflow-y-auto p-2">
        <SubPanel title={SECTIONS[section]} onBack={() => setSection(null)}>
          {section === 'icon' && (
            <div className="flex h-72 flex-col">
              <EmojiList
                onPick={(icon) => {
                  edit({ icon });
                  save();
                  onClose();
                }}
              />
            </div>
          )}
          {section === 'visibility' && <PropertyVisibility />}
          {section === 'properties' &&
            properties.map((property) => (
              <div key={property.id} className="flex items-center">
                <span className="text-muted-foreground flex w-24 shrink-0 items-center gap-1.5 text-sm">
                  <PropertyIcon type={property.type} />
                  <span className="truncate">{property.name}</span>
                </span>
                <div className="min-w-0 flex-1 [&_[data-cell]]:rounded-md">
                  <PropertyCell property={property} row={row} />
                </div>
              </div>
            ))}
          {section === 'open' &&
            OPEN_MODE_NAMES.map(([mode, name]) => (
              <button
                key={mode}
                type="button"
                className="hover:bg-accent h-7 rounded-md px-2 text-left text-sm"
                onClick={closing(() => onOpen(mode))}
              >
                {name}
              </button>
            ))}
          {section === 'group' &&
            moves?.groups.map((group) => (
              <button
                key={group.key}
                type="button"
                disabled={group.key === moves.current}
                className="hover:bg-accent flex min-h-7 items-center rounded-md px-2 disabled:opacity-40"
                onClick={closing(() => moves.toGroup(group.key))}
              >
                <GroupLabel
                  group={group}
                  property={properties.find(({ id }) => id === view.groupBy)!}
                />
              </button>
            ))}
        </SubPanel>
      </div>
    );
  }

  const canFill = can(page, 'content');
  const items: Item[] = [
    ['Edit icon', SmilePlus, open('icon'), canRename(page)],
    ['Edit property', Pencil, open('properties'), canFill && properties.length > 0],
    ['Property visibility', Eye, open('visibility'), canEdit],
    ['Open in', PanelRight, open('open'), true],
    ['Copy link', Link2, closing(() => void copyLink(pageHref(page))), true],
    ['Duplicate', Copy, closing(() => duplicate.mutate(page)), canDuplicate],
    ['Move to group', SquareKanban, open('group'), Boolean(moves?.groups.length)],
    ['Move up', ArrowUp, closing(() => moves?.up?.()), moves?.up !== undefined],
    ['Move down', ArrowDown, closing(() => moves?.down?.()), moves?.down !== undefined],
    ['Move to', CornerUpRight, closing(onMove), canMove],
    ['Move to Trash', Trash2, closing(() => trash.mutate(page)), can(page, 'edit')],
  ];
  return (
    <Command>
      <CommandInput autoFocus placeholder="Search actions…" />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup>
          {items
            .filter(([, , , isAllowed]) => isAllowed)
            .map(([label, Icon, run]) => (
              <CommandItem key={label} value={label} onSelect={run}>
                <Icon className="opacity-70" /> {label}
              </CommandItem>
            ))}
        </CommandGroup>
      </CommandList>
      <LastEdited row={row} />
    </Command>
  );
}

function LastEdited({ row: { page } }: { row: Row }) {
  const personName = usePersonName();
  return (
    <p className="text-muted-foreground border-t px-3 py-2 text-xs">
      Last edited{page.updatedBy && ` by ${personName(page.updatedBy)}`}
      <br />
      {formatLocal(toLocalMinute(new Date(page.updatedAt)))}
    </p>
  );
}
