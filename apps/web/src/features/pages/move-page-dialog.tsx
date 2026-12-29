'use client';

import type { PageDto } from '@nova/shared';
import { Building2, Lock } from 'lucide-react';
import type { ComponentProps } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { type MoveTarget, pageTargets, type RootSection, rootTargets } from './move-targets';
import { byTitle, PageOption } from './page-option';
import { pageTitle } from './page-tree';
import { useMovePage, usePages } from './use-pages';

const ROOTS = {
  workspace: { label: 'Workspace', hint: 'Every member can open it', icon: Building2 },
  private: { label: 'Private', hint: 'Only you and people you invite', icon: Lock },
} satisfies Record<RootSection, object>;

type Props = {
  page: PageDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & Pick<ComponentProps<typeof DialogContent>, 'onCloseAutoFocus'>;

export function MovePageDialog({ page, open, onOpenChange, onCloseAutoFocus }: Props) {
  const move = useMovePage(page);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-1/3 translate-y-0 overflow-hidden p-0"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogTitle className="sr-only">Move {pageTitle(page)}</DialogTitle>
        <DialogDescription className="sr-only">
          The page takes on the access of the place you move it to
        </DialogDescription>
        <Targets
          page={page}
          onPick={(target) => {
            onOpenChange(false);
            move.mutate(target);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function Targets({ page, onPick }: { page: PageDto; onPick: (target: MoveTarget) => void }) {
  const { data: pages = [] } = usePages(page.workspaceId);
  return (
    <Command filter={byTitle}>
      <CommandInput placeholder="Move page to…" />
      <CommandList>
        <CommandEmpty>No results</CommandEmpty>
        <CommandGroup heading="Sections">
          {rootTargets(page).map((section) => {
            const { label, hint, icon: Icon } = ROOTS[section];
            return (
              <CommandItem
                key={section}
                value={section}
                keywords={[label]}
                onSelect={() => onPick({ kind: 'root', section, label })}
              >
                <Icon /> {label}
                <span className="text-muted-foreground truncate text-xs">{hint}</span>
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandGroup heading="Pages">
          {pageTargets(pages, page).map((target) => (
            <PageOption
              key={target.id}
              page={target}
              pages={pages}
              onSelect={() => onPick({ kind: 'page', page: target })}
            />
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}
