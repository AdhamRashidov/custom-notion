import type { DatabaseDto, FileDto, PageDto, Property } from '@nova/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useShallow } from 'zustand/react/shallow';
import { startUpload, useUploads } from '@/features/files/uploads';
import { api } from '@/lib/api-client';
import { useDatabaseContext } from '../database-context';
import { cellValue } from '../rows';

/** Bitta katakdagi fayllar va shu katakka ketayotgan yuklashlar. */
export function useRowFiles(property: Property, row: PageDto) {
  const { page: database, actions } = useDatabaseContext();
  const client = useQueryClient();
  const prefix = `${row.id}:${property.id}:`;
  const uploadKeys = useUploads(
    useShallow((uploads) => Object.keys(uploads).filter((key) => key.startsWith(prefix))),
  );
  const queryKey = ['database', database.id];

  /** Yuklash davomida katak o'zgargan bo'lishi mumkin: oxirgi qiymatiga qo'shiladi. */
  const attach = async (file: FileDto) => {
    const data = await client.ensureQueryData({
      queryKey,
      queryFn: () => api<DatabaseDto>('GET', `/databases/${database.id}`),
    });
    client.setQueryData<DatabaseDto>(
      queryKey,
      (db) => db && { ...db, files: { ...db.files, [file.id]: file } },
    );
    const current = cellValue(property, { page: row, values: data.values[row.id] ?? {} });
    save([...(Array.isArray(current) ? current : []), file.id]);
  };
  const save = (ids: string[]) => actions.setValue(row, property.id, ids.length > 0 ? ids : null);

  return {
    uploadKeys,
    save,
    upload: (files: File[]) => {
      for (const file of files) startUpload(prefix + crypto.randomUUID(), row.id, file, attach);
    },
  };
}
