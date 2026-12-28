'use client';

import type { PageDto } from '@nova/shared';
import { ChevronRight, MoreHorizontal, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { PageActions } from '@/features/pages/page-actions';
import { PageIcon } from '@/features/pages/page-icon';
import { childrenOf, pageHref, pageTitle } from '@/features/pages/page-tree';
import { useCreatePage, useUpdatePage } from '@/features/pages/use-pages';
import { useUiStore } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

const INDENT_PX = 12;
const iconButton =
  'hover:bg-accent grid size-5 shrink-0 place-items-center rounded-sm [&_svg]:size-4';

/** `section` bitta sahifaning Favorites va Private'dagi ochiq holatini alohida saqlaydi. */
type Props = { page: PageDto; pages: PageDto[]; depth: number; section: string };

export function PageRow({ page, pages, depth, section }: Props) {
  const router = useRouter();
  const { pageId } = useParams<{ pageId?: string }>();
  const [renaming, setRenaming] = useState(false);
  const key = `${section}:${page.id}`;
  const open = useUiStore((s) => s.expanded[key] ?? false);
  const setExpanded = useUiStore((s) => s.setExpanded);
  const create = useCreatePage(page.workspaceId);
  const children = childrenOf(pages, page.id);
  const active = pageId === page.id;

  const addChild = () =>
    create.mutate(
      { parentId: page.id },
      {
        onSuccess: (child) => {
          setExpanded(key, true);
          router.push(pageHref(child));
        },
      },
    );

  return (
    <li>
      <div
        className={cn(
          'group/row hover:bg-accent flex h-[30px] items-center gap-1.5 rounded-md pr-1 text-sm font-medium',
          active && 'bg-accent text-foreground',
        )}
        style={{ paddingLeft: 8 + depth * INDENT_PX }}
      >
        <button
          aria-label={open ? 'Collapse' : 'Expand'}
          aria-expanded={open}
          className={cn(iconButton, 'group/toggle')}
          onClick={() => setExpanded(key, !open)}
        >
          <span className="group-focus-within/toggle:hidden group-hover/row:hidden">
            <PageIcon icon={page.icon} />
          </span>
          <ChevronRight
            className={cn(
              'hidden transition-transform group-focus-within/toggle:block group-hover/row:block',
              open && 'rotate-90',
            )}
          />
        </button>
        {renaming ? (
          <RenameInput page={page} onDone={() => setRenaming(false)} />
        ) : (
          <Link
            href={pageHref(page)}
            aria-current={active ? 'page' : undefined}
            className="min-w-0 flex-1 truncate py-1"
          >
            {pageTitle(page)}
          </Link>
        )}
        <span className="flex w-0 overflow-hidden group-focus-within/row:w-auto group-hover/row:w-auto has-aria-expanded:w-auto">
          <PageActions page={page} onRename={() => setRenaming(true)}>
            <button aria-label={`Actions for ${pageTitle(page)}`} className={iconButton}>
              <MoreHorizontal />
            </button>
          </PageActions>
          <button
            aria-label={`Add a page inside ${pageTitle(page)}`}
            className={iconButton}
            disabled={create.isPending}
            onClick={addChild}
          >
            <Plus />
          </button>
        </span>
      </div>
      {open && (
        <ul>
          {children.map((child) => (
            <PageRow
              key={child.id}
              page={child}
              pages={pages}
              depth={depth + 1}
              section={section}
            />
          ))}
          {children.length === 0 && (
            <li
              className="text-muted-foreground/70 py-1 text-sm"
              style={{ paddingLeft: 34 + depth * INDENT_PX }}
            >
              No pages inside
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function RenameInput({ page, onDone }: { page: PageDto; onDone: () => void }) {
  const { save } = useUpdatePage(page);
  const [title, setTitle] = useState(page.title);
  const commit = () => {
    if (title !== page.title) save({ title });
    onDone();
  };
  return (
    <input
      autoFocus
      aria-label="Rename page"
      maxLength={500}
      value={title}
      placeholder="New page"
      className="bg-background ring-ring/60 text-foreground min-w-0 flex-1 rounded-sm px-1 ring-2 outline-none"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setTitle(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) commit();
        if (e.key === 'Escape') onDone();
      }}
    />
  );
}
