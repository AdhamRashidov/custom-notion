import {
  type AddPropertyInput,
  type CreateRowInput,
  type DatabaseDto,
  type PageDto,
  type Property,
  type PropertyOption,
  type PropertyType,
  type PropertyValue,
  type UpdateOptionInput,
  type UpdateViewInput,
  mergeView,
  withoutOption,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { addCachedPage, patchCachedPage } from '@/features/pages/use-pages';
import { useUnsavedWarning } from '@/hooks/use-unsaved-warning';
import { api, ApiError } from '@/lib/api-client';

const databaseKey = (id: string) => ['database', id];

export function useDatabase(id: string) {
  return useQuery({
    queryKey: databaseKey(id),
    queryFn: () => api<DatabaseDto>('GET', `/databases/${id}`),
    // Ko'rinish butunligicha yoziladi: boshqa oynadagi o'zgarish qaytilganda darhol olinadi
    staleTime: 0,
  });
}

/** Yangi qator filtrlar talab qilgan qiymatlar bilan ochilishi mumkin. */
export function useCreateRow(database: PageDto, onCreated: (row: PageDto) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateRowInput) =>
      api<PageDto>('POST', `/databases/${database.id}/rows`, input),
    onSuccess: async (row, { values, atStart }) => {
      client.setQueryData<DatabaseDto>(
        databaseKey(database.id),
        (db) => db && { ...db, values: { ...db.values, [row.id]: values ?? {} } },
      );
      await addCachedPage(client, row, atStart ? 'start' : 'end');
      onCreated(row);
    },
  });
}

type Change = {
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  /** Javobni kutmasdan ekranda ko'rsatiladigan natija */
  apply?: (db: DatabaseDto) => DatabaseDto;
  /** Nima o'zgaryapti: shu joyning yangi o'zgarishi eski "Retry" ni bekor qiladi */
  target?: string;
  /** Qiymati o'zgargan qator */
  row?: PageDto;
};

const targetOf = ({ method, path, target }: Change) => target ?? `${method} ${path}`;

const mapProperty = (db: DatabaseDto, id: string, change: (p: Property) => Property) => ({
  ...db,
  properties: db.properties.map((p) => (p.id === id ? change(p) : p)),
});

function withValue(
  db: DatabaseDto,
  rowId: string,
  propertyId: string,
  value: PropertyValue | null,
) {
  const values = { ...db.values[rowId] };
  if (value === null) delete values[propertyId];
  else values[propertyId] = value;
  return { ...db, values: { ...db.values, [rowId]: values } };
}

function reorder(properties: Property[], id: string, afterId: string | null): Property[] {
  const moved = properties.filter((p) => p.id === id);
  const others = properties.filter((p) => p.id !== id);
  const index = afterId === null ? 0 : others.findIndex((p) => p.id === afterId) + 1;
  return others.toSpliced(index, 0, ...moved);
}

export type DatabaseActions = ReturnType<typeof useDatabaseActions>;

/**
 * Ustun, ko'rinish va katak o'zgarishlari. Darhol ko'rinadi, serverga navbat bilan boradi (scope),
 * navbat tugagach server holati qayta olinadi.
 */
export function useDatabaseActions(databaseId: string) {
  const client = useQueryClient();
  const queryKey = databaseKey(databaseId);
  const mutationKey = ['change-database', databaseId];
  const { mutate } = useMutation({
    mutationKey,
    scope: { id: mutationKey.join() },
    meta: { inlineError: true },
    mutationFn: ({ method, path, body }: Change) => api<unknown>(method, path, body),
    onMutate: async (change) => {
      const { apply } = change;
      toast.dismiss(targetOf(change));
      if (!apply) return;
      await client.cancelQueries({ queryKey });
      client.setQueryData<DatabaseDto>(queryKey, (db) => db && apply(db));
    },
    onSuccess: async (result, { row }) => {
      if (row) await patchCachedPage(client, row, { updatedAt: (result as PageDto).updatedAt });
    },
    onError: (error, change) => {
      const isTemporary = error instanceof ApiError && error.code === 'INTERNAL';
      if (!isTemporary) return toast.error(error.message);
      toast.error(error.message, {
        id: targetOf(change),
        duration: Infinity,
        action: { label: 'Retry', onClick: () => mutate(change) },
      });
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) === 1) void client.invalidateQueries({ queryKey });
    },
  });

  useUnsavedWarning(() => client.isMutating({ mutationKey }) > 0);

  const properties = `/databases/${databaseId}/properties`;
  const optionsOf = (propertyId: string) => `${properties}/${propertyId}/options`;

  return {
    setValue: (row: PageDto, propertyId: string, value: PropertyValue | null) =>
      mutate({
        method: 'PUT',
        path: `/pages/${row.id}/value`,
        body: { propertyId, value },
        target: `${row.id}:${propertyId}`,
        apply: (db) => withValue(db, row.id, propertyId, value),
        row,
      }),
    addProperty: (body: AddPropertyInput) => mutate({ method: 'POST', path: properties, body }),
    renameProperty: (id: string, name: string) =>
      mutate({
        method: 'PATCH',
        path: `${properties}/${id}`,
        body: { name },
        apply: (db) => mapProperty(db, id, (p) => ({ ...p, name })),
      }),
    changeType: (id: string, type: PropertyType) =>
      mutate({ method: 'PATCH', path: `${properties}/${id}`, body: { type } }),
    moveProperty: (id: string, afterId: string | null) =>
      mutate({
        method: 'POST',
        path: `${properties}/${id}/move`,
        body: { afterId },
        apply: (db) => ({ ...db, properties: reorder(db.properties, id, afterId) }),
      }),
    removeProperty: (id: string) =>
      mutate({
        method: 'DELETE',
        path: `${properties}/${id}`,
        apply: (db) => ({ ...db, properties: db.properties.filter((p) => p.id !== id) }),
      }),
    addOption: (propertyId: string, option: PropertyOption) =>
      mutate({
        method: 'POST',
        path: optionsOf(propertyId),
        body: option,
        apply: (db) =>
          mapProperty(db, propertyId, (p) => ({ ...p, options: [...p.options, option] })),
      }),
    updateOption: (propertyId: string, optionId: string, changes: UpdateOptionInput) =>
      mutate({
        method: 'PATCH',
        path: `${optionsOf(propertyId)}/${optionId}`,
        body: changes,
        apply: (db) =>
          mapProperty(db, propertyId, (p) => ({
            ...p,
            options: p.options.map((o) => (o.id === optionId ? { ...o, ...changes } : o)),
          })),
      }),
    removeOption: (propertyId: string, optionId: string) =>
      mutate({
        method: 'DELETE',
        path: `${optionsOf(propertyId)}/${optionId}`,
        apply: (db) => ({
          ...mapProperty(db, propertyId, (p) => ({
            ...p,
            options: p.options.filter((o) => o.id !== optionId),
          })),
          view: withoutOption(db.view, optionId),
        }),
      }),
    configureView: (changes: UpdateViewInput) =>
      mutate({
        method: 'PATCH',
        path: `/databases/${databaseId}/view`,
        body: changes,
        target: `${databaseId}:${Object.keys(changes).join()}`,
        apply: (db) => ({ ...db, view: mergeView(db.view, changes) }),
      }),
  };
}
