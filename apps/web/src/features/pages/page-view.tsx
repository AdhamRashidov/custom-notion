'use client';

import type { PageDto } from '@nova/shared';
import { SmilePlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { EditorHandle } from '@/features/editor/block-editor';
import { PageEditor } from '@/features/editor/page-editor';
import { OpenSidebarButton } from '@/features/sidebar/sidebar-toggle';
import { APP_NAME } from '@/lib/config';
import { pageHref } from '@/lib/routes';
import { IconPicker } from './icon-picker';
import { PageIcon } from './page-icon';
import { PageTitle } from './page-title';
import { PageTopbar } from './page-topbar';
import { childrenOf, pageTitle } from './page-tree';
import { TrashBanner } from './trash-banner';
import { usePage, useUpdatePage } from './use-pages';

export function PageView({ workspaceId, pageId }: { workspaceId: string; pageId: string }) {
  const router = useRouter();
  const editor = useRef<EditorHandle>(null);
  const { page, pages, error, refetch } = usePage(workspaceId, pageId);
  // Havolada boshqa workspace ko'rsatilgan: sahifa o'z manzilida ochiladi
  const correctHref = page && page.workspaceId !== workspaceId ? pageHref(page) : null;

  useEffect(() => {
    if (correctHref) router.replace(correctHref);
  }, [correctHref, router]);

  if (!page && error)
    return (
      <>
        <title>{APP_NAME}</title>
        <OpenSidebarButton className="m-2" />
        <ErrorState error={error} onRetry={refetch} />
      </>
    );
  if (!page || correctHref) return <PageSkeleton />;
  return (
    <>
      <title>{[page.icon, pageTitle(page)].filter(Boolean).join(' ')}</title>
      <PageTopbar page={page} pages={pages} />
      {page.trashedAt && <TrashBanner page={page} />}
      <div className="flex-1 overflow-y-auto">
        <article className="mx-auto w-full max-w-4xl px-6 pt-20 pb-[30vh] sm:px-24">
          {page.trashedAt ? (
            <>
              {page.icon && <p className="mb-2 text-[70px] leading-none">{page.icon}</p>}
              <h1 className="text-[40px] leading-[1.2] font-bold break-words">{pageTitle(page)}</h1>
            </>
          ) : (
            <PageHeader key={page.id} page={page} onEnter={() => editor.current?.focus()} />
          )}
          <div className="mt-3">
            <PageEditor key={page.id} page={page} ref={editor} />
          </div>
          <ul className="mt-2">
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

function PageHeader({ page, onEnter }: { page: PageDto; onEnter: () => void }) {
  const { edit, save } = useUpdatePage(page);
  const changeIcon = (icon: string | null) => {
    edit({ icon });
    save();
  };
  return (
    <header className="group">
      <IconPicker hasIcon={page.icon !== null} onChange={changeIcon}>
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
            className="text-muted-foreground -ml-2 text-sm opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100"
          >
            <SmilePlus /> Add icon
          </Button>
        )}
      </IconPicker>
      <PageTitle page={page} onEnter={onEnter} />
    </header>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy className="mx-auto w-full max-w-4xl space-y-4 px-6 pt-32 sm:px-24">
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
    </div>
  );
}
