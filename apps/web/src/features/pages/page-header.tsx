'use client';

import { coverOf, PAGE_COVERS, type PageDto } from '@nova/shared';
import { ImageIcon, SmilePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { IconPicker } from './icon-picker';
import { IconContent } from './page-icon';
import { canRename } from './page-permissions';
import { PageTitle } from './page-title';
import { pageTitle } from './page-tree';
import { useUpdatePage } from './use-pages';

type Props = {
  page: PageDto;
  /** Sarlavhada Enter bosilganda */
  onEnter?: () => void;
};

/** Muqovali sahifada ikonka uning pastki chetiga yarmi bilan chiqib turadi. */
const iconClass = ({ cover }: PageDto) =>
  cn('relative z-10 mb-2 text-[70px] leading-none', cover && '-mt-[78px]');
const HINT = 'text-muted-foreground text-sm';

export function PageHeader(props: Props) {
  const { page } = props;
  if (canRename(page)) return <EditableHeader {...props} />;
  return (
    <header>
      {page.icon && (
        <p className={cn('w-fit', iconClass(page))}>
          <IconContent icon={page.icon} />
        </p>
      )}
      <h1 className="text-[40px] leading-[1.2] font-bold break-words">{pageTitle(page)}</h1>
    </header>
  );
}

function EditableHeader({ page, onEnter }: Props) {
  const { edit, save } = useUpdatePage(page);
  const change = (changes: Pick<Partial<PageDto>, 'icon' | 'cover' | 'coverPosition'>) => {
    edit(changes);
    save();
  };
  const addCover = () => {
    const name = PAGE_COVERS[Math.floor(Math.random() * PAGE_COVERS.length)]!;
    change({ cover: coverOf(name) });
  };
  return (
    <header className="group">
      {page.icon && (
        <IconPicker page={page} onChange={(icon) => change({ icon })}>
          <button
            aria-label="Change icon"
            className={cn('hover:bg-accent -ml-1 block rounded-md p-1', iconClass(page))}
          >
            <IconContent icon={page.icon} />
          </button>
        </IconPicker>
      )}
      {(!page.icon || !page.cover) && (
        <div className="-ml-2 flex min-h-7 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-aria-expanded:opacity-100 [@media(hover:none)]:opacity-100">
          {!page.icon && (
            <IconPicker page={page} onChange={(icon) => change({ icon })}>
              <Button variant="ghost" className={HINT}>
                <SmilePlus /> Add icon
              </Button>
            </IconPicker>
          )}
          {!page.cover && (
            <Button variant="ghost" className={HINT} onClick={addCover}>
              <ImageIcon /> Add cover
            </Button>
          )}
        </div>
      )}
      <PageTitle page={page} onEnter={onEnter} />
    </header>
  );
}
