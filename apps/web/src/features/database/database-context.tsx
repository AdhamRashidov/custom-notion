'use client';

import type { DatabaseDto, DatabaseViewDto, PageDto } from '@nova/shared';
import { createContext, type ReactNode, useContext, useState } from 'react';
import { useMe } from '@/features/auth/use-auth';
import { can } from '@/features/pages/page-permissions';
import { NOBODY, type People } from './people';
import type { Row } from './rows';
import { useActiveView } from './use-active-view';
import { type DatabaseActions, useDatabaseActions } from './use-database';

/** "View settings" oynasining ochiq bo'limi; `new` = hozirgina qo'shilgan ko'rinish. */
export type SettingsSection = 'new' | 'main' | 'layout' | 'visibility' | 'sort' | 'group';

export type DatabaseContext = Pick<DatabaseDto, 'properties' | 'views' | 'files'> & {
  /** Database sahifasi */
  page: PageDto;
  /** Ochiq turgan ko'rinish */
  view: DatabaseViewDto;
  openView: (id: string) => void;
  /** Ustunlar, variantlar va ko'rinishni o'zgartira oladi */
  canEdit: boolean;
  /** Filtrlanmagan barcha qatorlar */
  rows: Row[];
  people: People;
  actions: DatabaseActions;
  settings: SettingsSection | null;
  openSettings: (section: SettingsSection | null) => void;
};

/** Ommaviy tahrirlash `actions` ni almashtirib beradi; boshqa joyda `useDatabaseContext`. */
export const Context = createContext<DatabaseContext | null>(null);

type Props = {
  /** Database sahifasi va uning ma'lumoti */
  page: PageDto;
  data: DatabaseDto;
  pages: PageDto[];
  children: ReactNode;
};

export function DatabaseProvider({ page: database, data, pages, children }: Props) {
  const { properties, views, values, files } = data;
  const { view, openView } = useActiveView(database.id, views);
  const actions = useDatabaseActions(database.id, view.id);
  const rows = pages
    .filter((page) => page.parentId === database.id)
    .map((page) => ({ page, values: values[page.id] ?? {}, files }));
  const canEdit = can(database, 'edit');
  // Faqat xotiradan: kirmagan odamda bu so'rov login'ga olib ketardi
  const { data: me } = useMe(false);
  const people: People = {
    me: me?.id,
    nameOf: (id) => data.people[id] ?? (id === me?.id ? me.name : NOBODY.nameOf(id)),
  };
  const [settings, openSettings] = useState<SettingsSection | null>(null);
  const value = {
    page: database,
    properties,
    views,
    files,
    view,
    openView,
    rows,
    people,
    actions,
    canEdit,
  };
  return <Context value={{ ...value, settings, openSettings }}>{children}</Context>;
}

export function useDatabaseContext(): DatabaseContext {
  const context = useContext(Context);
  if (!context) throw new Error('DatabaseProvider topilmadi');
  return context;
}

/** Odamning ismi id bo'yicha: jadvalda ko'rinadigan hamma odam uchun, ketganlari ham. */
export const usePersonName = (): People['nameOf'] => useDatabaseContext().people.nameOf;
