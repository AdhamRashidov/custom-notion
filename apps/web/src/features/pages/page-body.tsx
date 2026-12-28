'use client';

import type { PageDto } from '@nova/shared';
import { Table2 } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { RowProperties } from '@/features/database/row-properties';
import type { EditorHandle } from '@/features/editor/block-editor';
import { PageEditor } from '@/features/editor/page-editor';
import { pageHref } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { PageHeader } from './page-header';
import { PageIcon } from './page-icon';
import { childrenOf, databaseOf, pageTitle } from './page-tree';
import { useTurnIntoDatabase } from './use-pages';

type Props = { page: PageDto; pages: PageDto[]; className?: string };

/** Sahifaning o'zi: to'liq ekranda ham, jadval yonidagi oynada ham bir xil. */
export function PageBody({ page, pages, className }: Props) {
  const editor = useRef<EditorHandle>(null);
  const database = databaseOf(pages, page);
  const children = childrenOf(pages, page.id);
  return (
    <article className={cn('mx-auto w-full max-w-4xl pb-[30vh]', className)}>
      {page.trashedAt ? (
        <>
          {page.icon && <p className="mb-2 text-[70px] leading-none">{page.icon}</p>}
          <h1 className="text-[40px] leading-[1.2] font-bold break-words">{pageTitle(page)}</h1>
        </>
      ) : (
        <PageHeader key={page.id} page={page} onEnter={() => editor.current?.focus()} />
      )}
      {database && <RowProperties page={page} database={database} pages={pages} />}
      <div className="mt-3">
        <PageEditor
          key={page.id}
          page={page}
          ref={editor}
          emptyState={children.length === 0 && !database && <GetStarted page={page} />}
        />
      </div>
      <ul className="mt-2">
        {children.map((child) => (
          <li key={child.id}>
            <Link
              href={pageHref(child)}
              className="hover:bg-accent flex items-center gap-2 rounded-md px-1 py-1"
            >
              <PageIcon page={child} />
              <span className="truncate border-b font-medium">{pageTitle(child)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}

/** Bo'sh sahifani database'ga aylantirish. */
function GetStarted({ page }: { page: PageDto }) {
  const convert = useTurnIntoDatabase(page);
  return (
    <div className="mt-6">
      <p className="text-muted-foreground mb-2 text-sm">Get started with</p>
      <Button variant="secondary" disabled={convert.isPending} onClick={() => convert.mutate()}>
        <Table2 /> Database
      </Button>
    </div>
  );
}
