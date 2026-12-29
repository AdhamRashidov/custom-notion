'use client';

import { PAGE_TITLE_MAX, type PageDto } from '@nova/shared';
import { ChevronRight, MoreHorizontal, Plus } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PageActions } from '@/features/pages/page-actions';
import { PageIcon } from '@/features/pages/page-icon';
import { can } from '@/features/pages/page-permissions';
import { childrenOf, pageTitle, untitled } from '@/features/pages/page-tree';
import { useCreatePage, useUpdatePage } from '@/features/pages/use-pages';
import { pageHref } from '@/lib/routes';
import { useUiStore } from '@/lib/ui-store';
import { cn } from '@/lib/utils';

const INDENT_PX = 12;
const MAX_INDENT = 6; // chuqurroq qatorlarda ham sarlavhaga joy qolsin
const iconButton =
  'hover:bg-accent grid size-5 shrink-0 place-items-center rounded-sm [&_svg]:size-4 [@media(hover:none)]:size-7';

type Props = { page: PageDto; pages: PageDto[]; depth: number };

export function PageRow({ page, pages, depth }: Props) {
  const { pageId } = useParams<{ pageId?: string }>();
  const [renaming, setRenaming] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const open = useUiStore((s) => s.expanded[page.id] ?? false);
  const setExpanded = useUiStore((s) => s.setExpanded);
  const create = useCreatePage(page.workspaceId);
  // Jadval qatorlari yuzlab bo'lishi mumkin: ular sidebar'da emas, jadvalning o'zida
  const isDatabase = page.kind === 'database';
  const children = isDatabase ? [] : childrenOf(pages, page.id);
  const active = pageId === page.id;
  const title = pageTitle(page);
  const indent = Math.min(depth, MAX_INDENT) * INDENT_PX;

  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  return (
    <li>
      <div
        ref={row}
        className={cn(
          'group/row hover:bg-accent flex h-[30px] items-center gap-2 rounded-md pr-1 text-sm font-medium',
          active && 'bg-accent text-foreground',
        )}
        style={{ paddingLeft: 10 + indent }}
      >
        {isDatabase ? (
          <PageIcon page={page} className="mx-px" />
        ) : (
          <button
            aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
            aria-expanded={open}
            className="group/toggle hover:bg-accent flex h-5 min-w-5 shrink-0 items-center justify-center rounded-sm [@media(hover:none)]:h-7"
            onClick={() => setExpanded(page.id, !open)}
          >
            <ChevronRight
              className={cn(
                'hidden size-4 transition-transform group-hover/row:block group-focus-visible/toggle:block [@media(hover:none)]:block',
                open && 'rotate-90',
              )}
            />
            <span className="group-hover/row:hidden group-focus-visible/toggle:hidden">
              <PageIcon page={page} />
            </span>
          </button>
        )}
        {renaming ? (
          <RenameInput page={page} onDone={() => setRenaming(false)} />
        ) : (
          <Link
            href={pageHref(page)}
            aria-current={active ? 'page' : undefined}
            className="min-w-0 flex-1 truncate py-1"
          >
            {title}
          </Link>
        )}
        <span className="flex w-0 overflow-hidden group-hover/row:w-auto group-has-focus-visible/row:w-auto has-aria-expanded:w-auto [@media(hover:none)]:w-auto">
          <PageActions page={page} onRename={() => setRenaming(true)}>
            <button aria-label={`Actions for ${title}`} className={iconButton}>
              <MoreHorizontal />
            </button>
          </PageActions>
          {can(page, 'content') && (
            <button
              aria-label={`Add a page inside ${title}`}
              className={iconButton}
              disabled={create.isPending}
              onClick={() =>
                create.mutate(
                  { parentId: page.id },
                  { onSuccess: () => setExpanded(page.id, !isDatabase) },
                )
              }
            >
              <Plus />
            </button>
          )}
        </span>
      </div>
      {open && !isDatabase && (
        <ul className="mt-px space-y-px">
          {children.map((child) => (
            <PageRow key={child.id} page={child} pages={pages} depth={depth + 1} />
          ))}
          {children.length === 0 && (
            <li className="text-muted-foreground py-1 text-sm" style={{ paddingLeft: 38 + indent }}>
              No pages inside
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function RenameInput({ page, onDone }: { page: PageDto; onDone: () => void }) {
  const { edit, save } = useUpdatePage(page);
  const [title, setTitle] = useState(page.title);
  const commit = () => {
    if (title !== page.title) {
      edit({ title });
      save();
    }
    onDone();
  };
  return (
    <input
      autoFocus
      aria-label="Rename page"
      maxLength={PAGE_TITLE_MAX}
      value={title}
      placeholder={untitled(page)}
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
