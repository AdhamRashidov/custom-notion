'use client';

import { type DatabaseViewDto, LAYOUT_NAMES, type ViewLayout } from '@nova/shared';
import { ArrowLeft, ArrowRight, Copy, Link, Pencil, Plus, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useAfterClose } from '@/hooks/use-after-close';
import { useDraft } from '@/hooks/use-draft';
import { copyLink } from '@/lib/copy-link';
import { cn } from '@/lib/utils';
import { useDatabaseContext } from './database-context';
import { LAYOUTS } from './layouts';
import { viewHref } from './use-active-view';

const TAB = 'flex h-7 max-w-56 min-w-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium';

/** Database'ning ko'rinishlari. Ochig'i yana bosilsa uning menyusi chiqadi. */
export function ViewTabs() {
  const { views, view, openView, canEdit } = useDatabaseContext();
  const [renaming, setRenaming] = useState<string | null>(null);
  return (
    <div role="tablist" aria-label="Views" className="flex min-w-0 flex-wrap items-center gap-0.5">
      {views.map((item) => {
        const { icon: Icon } = LAYOUTS[item.layout];
        const isActive = item.id === view.id;
        const tab = (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={cn(
              TAB,
              isActive ? 'bg-accent' : 'text-muted-foreground hover:bg-accent/60 font-normal',
            )}
            onClick={isActive ? undefined : () => openView(item.id)}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.name}</span>
          </button>
        );
        if (renaming === item.id) {
          return <RenameView key={item.id} view={item} onDone={() => setRenaming(null)} />;
        }
        if (!isActive || !canEdit) return tab;
        return (
          <ViewMenu key={item.id} view={item} onRename={() => setRenaming(item.id)}>
            {tab}
          </ViewMenu>
        );
      })}
      {canEdit && <AddView />}
    </div>
  );
}

function RenameView({ view, onDone }: { view: DatabaseViewDto; onDone: () => void }) {
  const { actions } = useDatabaseContext();
  const { text, setText } = useDraft(view.name, (name) => {
    if (name.trim()) actions.configureView({ name: name.trim() }, view.id);
  });
  return (
    <Input
      autoFocus
      aria-label="View name"
      maxLength={80}
      value={text}
      className="h-7 w-40"
      onFocus={(event) => event.target.select()}
      onChange={(event) => setText(event.target.value)}
      onBlur={onDone}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) onDone();
        if (event.key === 'Escape') onDone();
      }}
    />
  );
}

type MenuProps = { view: DatabaseViewDto; onRename: () => void; children: ReactNode };

function ViewMenu({ view, onRename, children }: MenuProps) {
  const { page, views, actions, openView } = useDatabaseContext();
  const [isDeleting, setIsDeleting] = useState(false);
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  const index = views.findIndex(({ id }) => id === view.id);
  const move = (after: number) => actions.moveView(view.id, views[after]?.id ?? null);
  const duplicate = () => {
    const id = crypto.randomUUID();
    actions.addView({ id, layout: view.layout, copyOf: view.id }, () => openView(id));
  };
  const remove = () => {
    setIsDeleting(false);
    openView((views[index - 1] ?? views[index + 1])!.id);
    actions.removeView(view.id);
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent className="w-52" onCloseAutoFocus={onCloseAutoFocus}>
          <DropdownMenuItem onSelect={() => afterClose(onRename)}>
            <Pencil /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void copyLink(viewHref(page, view.id))}>
            <Link /> Copy link to view
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={duplicate}>
            <Copy /> Duplicate view
          </DropdownMenuItem>
          {views.length > 1 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={index === 0} onSelect={() => move(index - 2)}>
                <ArrowLeft /> Move left
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={index === views.length - 1}
                onSelect={() => move(index + 1)}
              >
                <ArrowRight /> Move right
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setIsDeleting(true)}>
                <Trash2 /> Delete view
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {isDeleting && (
        <ConfirmDialog
          open
          onOpenChange={setIsDeleting}
          title={`Delete “${view.name}”?`}
          description="Only the view is deleted. Its pages stay in the database."
          confirmLabel="Delete view"
          onConfirm={remove}
        />
      )}
    </>
  );
}

function AddView() {
  const { actions, openView, openSettings } = useDatabaseContext();
  const { afterClose, onCloseAutoFocus } = useAfterClose();
  const add = (layout: ViewLayout) => {
    const id = crypto.randomUUID();
    actions.addView({ id, layout }, () => {
      openView(id);
      openSettings('new');
    });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Add a new view">
          <Plus />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-89 max-w-[calc(100vw-1rem)]"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DropdownMenuLabel>Add a new view</DropdownMenuLabel>
        <div className="grid grid-cols-4 gap-1">
          {Object.entries(LAYOUTS).map(([layout, { icon: Icon }]) => (
            <DropdownMenuItem
              key={layout}
              className="h-16 flex-col justify-center gap-1.5 text-xs"
              onSelect={() => afterClose(() => add(layout as ViewLayout))}
            >
              <Icon className="size-5 opacity-70" /> {LAYOUT_NAMES[layout as ViewLayout]}
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
