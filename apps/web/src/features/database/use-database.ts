import {
  type AddPropertyInput,
  type AddViewInput,
  moveOption,
  type MoveOptionInput,
  type PersonDto,
  type PropertySettings,
  type CreateRowInput,
  type DatabaseDto,
  type DatabaseSchemaDto,
  type DatabaseViewDto,
  type PageDto,
  type Property,
  type PropertyOption,
  type PropertyType,
  type PropertyValue,
  type UpdateOptionInput,
  type UpdateViewInput,
  type ViewLayout,
  mergeView,
  withoutOption,
} from '@nova/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { addCachedPage, inBulks, patchCachedPage } from '@/features/pages/use-pages';
import { useUnsavedWarning } from '@/hooks/use-unsaved-warning';
import { api, isTemporary } from '@/lib/api-client';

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
export function useCreateRow(database: PageDto) {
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
    },
  });
}

type Change = {
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  /** Javobni kutmasdan ekranda ko'rsatiladigan natija */
  apply?: (db: DatabaseDto) => DatabaseDto;
  /** Server ustun yoki ko'rinish yaratgan bo'lishi mumkin: javobi darhol olinadi */
  onDone?: () => void;
  /** Nima o'zgaryapti: shu joyning yangi o'zgarishi eski "Retry" ni bekor qiladi */
  target?: string;
  /** Qiymati o'zgargan qator */
  row?: PageDto;
  /** "Retry" bosilganda butun o'zgarishning o'rniga */
  retry?: () => void;
};

// `dismiss` kechikib ishlaydi: id takrorlansa, darhol chiqqan yangi xato ham eskisi bilan yopilib ketadi
let errorCount = 0;
const errorId = (target: string) => `${target}#${errorCount++}`;

function dismissErrors(target: string): void {
  for (const { id } of toast.getToasts()) {
    if (String(id).startsWith(`${target}#`)) toast.dismiss(id);
  }
}

const targetOf = ({ method, path, target }: Change) => target ?? `${method} ${path}`;

const mapProperty = (db: DatabaseDto, id: string, change: (p: Property) => Property) => ({
  ...db,
  properties: db.properties.map((p) => (p.id === id ? change(p) : p)),
});

const mapView = (
  db: DatabaseDto,
  id: string,
  change: (view: DatabaseViewDto) => DatabaseViewDto,
) => ({ ...db, views: db.views.map((view) => (view.id === id ? change(view) : view)) });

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

/** Har katakka oxirgi yozuv: eskirgan "Retry" undan keyin yozilgan qiymatni bosib ketmaydi. */
const lastWrites = new Map<string, symbol>();

function trackWrite(rowIds: string[], propertyId: string): (rowId: string) => boolean {
  const write = Symbol();
  for (const rowId of rowIds) lastWrites.set(`${rowId}:${propertyId}`, write);
  return (rowId) => lastWrites.get(`${rowId}:${propertyId}`) === write;
}

function reorder<T extends { id: string }>(items: T[], id: string, afterId: string | null): T[] {
  const moved = items.filter((p) => p.id === id);
  const others = items.filter((p) => p.id !== id);
  const index = afterId === null ? 0 : others.findIndex((p) => p.id === afterId) + 1;
  return others.toSpliced(index, 0, ...moved);
}

export type DatabaseActions = ReturnType<typeof useDatabaseActions>;

/**
 * Ustun, ko'rinish va katak o'zgarishlari. Darhol ko'rinadi, serverga navbat bilan boradi (scope),
 * navbat tugagach server holati qayta olinadi.
 */
export function useDatabaseActions(databaseId: string, viewId: string) {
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
      dismissErrors(targetOf(change));
      if (!apply) return;
      await client.cancelQueries({ queryKey });
      client.setQueryData<DatabaseDto>(queryKey, (db) => db && apply(db));
    },
    onSuccess: async (result, { row, onDone }) => {
      if (onDone) {
        const schema = result as DatabaseSchemaDto;
        client.setQueryData<DatabaseDto>(queryKey, (db) => db && { ...db, ...schema });
        onDone();
      }
      if (row) {
        const { updatedAt, updatedBy } = result as PageDto;
        await patchCachedPage(client, row, { updatedAt, updatedBy });
      }
    },
    onError: (error, change) => {
      if (!isTemporary(error)) return toast.error(error.message);
      toast.error(error.message, {
        id: errorId(targetOf(change)),
        duration: Infinity,
        action: { label: 'Retry', onClick: () => (change.retry ?? mutate)(change) },
      });
    },
    onSettled: () => {
      if (client.isMutating({ mutationKey }) === 1) void client.invalidateQueries({ queryKey });
    },
  });

  useUnsavedWarning(() => client.isMutating({ mutationKey }) > 0);

  const properties = `/databases/${databaseId}/properties`;
  const views = `/databases/${databaseId}/views`;
  const optionsOf = (propertyId: string) => `${properties}/${propertyId}/options`;

  const setValues = (ids: string[], propertyId: string, value: PropertyValue | null) => {
    const isLatest = trackWrite(ids, propertyId);
    mutate({
      method: 'PUT',
      path: `/databases/${databaseId}/values`,
      body: { rowIds: ids, propertyId, value },
      target: `bulk:${ids[0]}:${propertyId}`,
      apply: (db) => ids.reduce((next, id) => withValue(next, id, propertyId, value), db),
      retry: () => {
        const rest = ids.filter(isLatest);
        if (rest.length > 0) setValues(rest, propertyId, value);
      },
    });
  };

  return {
    /** `people`: tanlangan odamlarning ismi javobni kutmasdan ko'rinishi uchun */
    setValue: (
      row: PageDto,
      propertyId: string,
      value: PropertyValue | null,
      people: PersonDto[] = [],
    ) => {
      const isLatest = trackWrite([row.id], propertyId);
      const change: Change = {
        method: 'PUT',
        path: `/pages/${row.id}/value`,
        body: { propertyId, value },
        target: `${row.id}:${propertyId}`,
        apply: (db) => {
          const chosen = people.filter(({ id }) => [value].flat().includes(id));
          const names = Object.fromEntries(chosen.map(({ id, name }) => [id, name]));
          return {
            ...withValue(db, row.id, propertyId, value),
            people: { ...db.people, ...names },
          };
        },
        row,
        retry: () => {
          if (isLatest(row.id)) mutate(change);
        },
      };
      mutate(change);
    },
    /** Bitta qiymat bir nechta qatorga */
    setValues: (rows: PageDto[], propertyId: string, value: PropertyValue | null) => {
      for (const ids of inBulks(rows)) setValues(ids, propertyId, value);
    },
    addProperty: (body: AddPropertyInput) => mutate({ method: 'POST', path: properties, body }),
    renameProperty: (id: string, name: string) =>
      mutate({
        method: 'PATCH',
        path: `${properties}/${id}`,
        body: { name },
        apply: (db) => mapProperty(db, id, (p) => ({ ...p, name })),
      }),
    configureProperty: (id: string, settings: PropertySettings) =>
      mutate({
        method: 'PATCH',
        path: `${properties}/${id}`,
        body: settings,
        target: `${id}:${Object.keys(settings).join()}`,
        apply: (db) => mapProperty(db, id, (p) => ({ ...p, ...settings })),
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
    moveOption: (propertyId: string, optionId: string, to: MoveOptionInput) =>
      mutate({
        method: 'POST',
        path: `${optionsOf(propertyId)}/${optionId}/move`,
        body: to,
        apply: (db) =>
          mapProperty(db, propertyId, (p) => ({
            ...p,
            options: moveOption(p.options, optionId, to),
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
          views: db.views.map((view) => withoutOption(view, optionId)),
        }),
      }),
    /** Ochiq turgan ko'rinishniki; boshqasiniki uchun `id` beriladi. */
    configureView: (changes: UpdateViewInput, id = viewId) =>
      mutate({
        method: 'PATCH',
        path: `${views}/${id}`,
        body: changes,
        target: `${id}:${Object.keys(changes).join()}`,
        apply: (db) => mapView(db, id, (view) => mergeView(view, changes)),
      }),
    /** Board guruhsiz, Calendar sanasiz bo'lmaydi: kerakli ustunni server tanlaydi. */
    changeLayout: (layout: ViewLayout) =>
      mutate({
        method: 'PATCH',
        path: `${views}/${viewId}`,
        body: { layout },
        target: `${viewId}:layout`,
        onDone: () => {},
      }),
    addView: (input: AddViewInput, onDone: () => void) =>
      mutate({ method: 'POST', path: views, body: input, onDone }),
    moveView: (id: string, afterId: string | null) =>
      mutate({
        method: 'POST',
        path: `${views}/${id}/move`,
        body: { afterId },
        apply: (db) => ({ ...db, views: reorder(db.views, id, afterId) }),
      }),
    removeView: (id: string) =>
      mutate({
        method: 'DELETE',
        path: `${views}/${id}`,
        apply: (db) => ({ ...db, views: db.views.filter((view) => view.id !== id) }),
      }),
  };
}
