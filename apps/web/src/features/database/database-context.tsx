'use client';

import type { DatabaseDto, PageDto } from '@nova/shared';
import { createContext, type ReactNode, useContext } from 'react';
import { can } from '@/features/pages/page-permissions';
import type { Row } from './rows';
import { type DatabaseActions, useDatabaseActions } from './use-database';

type DatabaseContext = Pick<DatabaseDto, 'properties' | 'view'> & {
  /** Ustunlar, variantlar va ko'rinishni o'zgartira oladi */
  canEdit: boolean;
  /** Filtrlanmagan barcha qatorlar */
  rows: Row[];
  actions: DatabaseActions;
};

const Context = createContext<DatabaseContext | null>(null);

type Props = {
  /** Database sahifasi va uning ma'lumoti */
  page: PageDto;
  data: DatabaseDto;
  pages: PageDto[];
  children: ReactNode;
};

export function DatabaseProvider({ page: database, data, pages, children }: Props) {
  const actions = useDatabaseActions(database.id);
  const { properties, view, values } = data;
  const rows = pages
    .filter((page) => page.parentId === database.id)
    .map((page) => ({ page, values: values[page.id] ?? {} }));
  const canEdit = can(database, 'edit');
  return <Context value={{ properties, view, rows, actions, canEdit }}>{children}</Context>;
}

export function useDatabaseContext(): DatabaseContext {
  const context = useContext(Context);
  if (!context) throw new Error('DatabaseProvider topilmadi');
  return context;
}
