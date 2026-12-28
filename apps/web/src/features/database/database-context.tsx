'use client';

import type { DatabaseDto, PageDto } from '@nova/shared';
import { createContext, type ReactNode, useContext } from 'react';
import type { Row } from './rows';
import { type DatabaseActions, useDatabaseActions } from './use-database';

type DatabaseContext = Pick<DatabaseDto, 'properties' | 'view'> & {
  /** Filtrlanmagan barcha qatorlar */
  rows: Row[];
  actions: DatabaseActions;
};

const Context = createContext<DatabaseContext | null>(null);

type Props = { databaseId: string; database: DatabaseDto; pages: PageDto[]; children: ReactNode };

export function DatabaseProvider({ databaseId, database, pages, children }: Props) {
  const actions = useDatabaseActions(databaseId);
  const { properties, view, values } = database;
  const rows = pages
    .filter((page) => page.parentId === databaseId)
    .map((page) => ({ page, values: values[page.id] ?? {} }));
  return <Context value={{ properties, view, rows, actions }}>{children}</Context>;
}

export function useDatabaseContext(): DatabaseContext {
  const context = useContext(Context);
  if (!context) throw new Error('DatabaseProvider topilmadi');
  return context;
}
