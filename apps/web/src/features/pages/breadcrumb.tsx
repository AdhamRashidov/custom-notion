'use client';

import type { PageDto } from '@nova/shared';
import Link from 'next/link';
import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { pageHref } from '@/lib/routes';
import { PageIcon } from './page-icon';
import { ancestorsOf, pageTitle } from './page-tree';

const Separator = () => <span className="text-muted-foreground/60 px-0.5">/</span>;

/** Uzun yo'lda faqat ildiz, ota va sahifaning o'zi ko'rinadi; oradagilari "…" menyusida. */
export function Breadcrumb({ page, pages }: { page: PageDto; pages: PageDto[] }) {
  const ancestors = ancestorsOf(pages, page);
  const hidden = ancestors.slice(1, -1);
  const visible = [...ancestors.filter((p) => !hidden.includes(p)), page];
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center">
      {visible.map((p, i) => (
        <Fragment key={p.id}>
          {i > 0 && <Separator />}
          {i === 1 && hidden.length > 0 && (
            <>
              <HiddenPages pages={hidden} />
              <Separator />
            </>
          )}
          <Link
            href={pageHref(p)}
            aria-current={p.id === page.id ? 'page' : undefined}
            className="hover:bg-accent flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-1"
          >
            <PageIcon icon={p.icon} />
            <span className="truncate">{pageTitle(p)}</span>
          </Link>
        </Fragment>
      ))}
    </nav>
  );
}

function HiddenPages({ pages }: { pages: PageDto[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Show hidden pages">
          …
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        {pages.map((p) => (
          <DropdownMenuItem key={p.id} asChild>
            <Link href={pageHref(p)}>
              <PageIcon icon={p.icon} />
              <span className="truncate">{pageTitle(p)}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
