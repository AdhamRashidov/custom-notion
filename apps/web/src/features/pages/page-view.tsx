'use client';

import type { PageDto } from '@nova/shared';
import { SmilePlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { IconPicker } from './icon-picker';
import { PageIcon } from './page-icon';
import { PageTitle } from './page-title';
import { PageTopbar } from './page-topbar';
import { childrenOf, pageHref, pageTitle } from './page-tree';
import { useDeletePage, usePage, useRestorePage, useUpdatePage } from './use-pages';

export function PageView({ workspaceId, pageId }: { workspaceId: string; pageId: string }) {
  const { page, pages, error, refetch } = usePage(workspaceId, pageId);
  if (error) return <ErrorState message={error.message} onRetry={refetch} />;
  if (!page) return <PageSkeleton />;
  return (
    <>
      <PageTopbar page={page} pages={pages} />
      {page.trashedAt && <TrashBanner page={page} />}
      <div className="flex-1 overflow-y-auto">
        <article className="mx-auto w-full max-w-[900px] px-6 pt-20 pb-[30vh] sm:px-24">
          {page.trashedAt ? (
            <>
              {page.icon && <p className="mb-2 text-[70px] leading-none">{page.icon}</p>}
              <h1 className="text-[40px] leading-[1.2] font-bold break-words">{pageTitle(page)}</h1>
            </>
          ) : (
            <PageHeader key={page.id} page={page} />
          )}
          <ul className="mt-4">
            {childrenOf(pages, page.id).map((child) => (
              <li key={child.id}>
                <Link
                  href={pageHref(child)}
                  className="hover:bg-accent flex items-center gap-2 rounded-md px-1 py-1"
                >
                  <PageIcon icon={child.icon} />
                  <span className="truncate border-b font-medium">{pageTitle(child)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </article>
      </div>
    </>
  );
}

function PageHeader({ page }: { page: PageDto }) {
  const { save } = useUpdatePage(page);
  return (
    <header className="group">
      <IconPicker hasIcon={page.icon !== null} onChange={(icon) => save({ icon })}>
        {page.icon ? (
          <button
            aria-label="Change icon"
            className="hover:bg-accent mb-2 -ml-1 rounded-md p-1 text-[70px] leading-none"
          >
            {page.icon}
          </button>
        ) : (
          <Button
            variant="ghost"
            className="text-muted-foreground -ml-2 text-sm opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100"
          >
            <SmilePlus /> Add icon
          </Button>
        )}
      </IconPicker>
      <PageTitle page={page} />
    </header>
  );
}

function TrashBanner({ page }: { page: PageDto }) {
  const router = useRouter();
  const restore = useRestorePage();
  const remove = useDeletePage();
  return (
    <div
      role="status"
      className="bg-destructive flex flex-wrap items-center justify-center gap-3 px-4 py-2 text-sm text-white"
    >
      This page is in Trash.
      <button
        className="rounded-md border border-white/60 px-2 py-0.5"
        onClick={() => restore.mutate(page)}
      >
        Restore page
      </button>
      <button
        className="rounded-md border border-white/60 px-2 py-0.5"
        onClick={() =>
          remove.mutate(page, { onSuccess: () => router.push(`/w/${page.workspaceId}`) })
        }
      >
        Delete permanently
      </button>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy className="mx-auto w-full max-w-[900px] space-y-4 px-6 pt-32 sm:px-24">
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}
