'use client';

import type { PageDto } from '@nova/shared';
import { SmilePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconPicker } from './icon-picker';
import { PageTitle } from './page-title';
import { useUpdatePage } from './use-pages';

/** Tahrirlanadigan ikonka va sarlavha. `onEnter`: sarlavhada Enter bosilganda. */
export function PageHeader({ page, onEnter }: { page: PageDto; onEnter?: () => void }) {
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
