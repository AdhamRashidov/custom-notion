import { FILE_MAX_BYTES, FILE_NAME_MAX, FILE_TOO_LARGE, type FileDto } from '@nova/shared';
import { toast } from 'sonner';
import { create } from 'zustand';
import { send, type Transfer } from './transfer';

export type Upload = { name: string; percent: number; error: string | null };

/** Yo'ldagi yuklashlar, qayerga tushishi bo'yicha (blok id'si, katak, muqova). Sahifa almashsa ham davom etadi. */
export const useUploads = create<Record<string, Upload>>(() => ({}));

type Job = {
  transfer: Transfer;
  onDone: (file: FileDto) => void | Promise<void>;
  stop: AbortController;
};
const jobs = new Map<string, Job>();

const update = (key: string, changes: Partial<Upload>) =>
  useUploads.setState((uploads) =>
    uploads[key] ? { [key]: { ...uploads[key], ...changes } } : uploads,
  );

function forget(key: string) {
  jobs.delete(key);
  useUploads.setState(({ [key]: _done, ...others }) => others, true);
  if (jobs.size === 0) window.removeEventListener('beforeunload', warn);
}

/** Oyna yopilsa fayl yo'qoladi: uni qayta o'qib bo'lmaydi. */
const warn = (event: BeforeUnloadEvent) => event.preventDefault();

async function run(key: string) {
  const job = jobs.get(key);
  if (!job) return;
  const { transfer, onDone, stop } = job;
  update(key, { error: null });
  try {
    const file = await send(
      transfer,
      (fraction) => {
        const percent = Math.min(99, Math.floor(fraction * 100));
        if (useUploads.getState()[key]?.percent !== percent) update(key, { percent });
      },
      stop.signal,
    );
    await onDone(file);
    forget(key);
  } catch (error) {
    if (stop.signal.aborted) return;
    const reason = error instanceof Error ? error.message : 'Something went wrong';
    update(key, { error: reason });
    toast.error(`Couldn’t upload “${transfer.file.name}”. ${reason}`, { id: 'upload' });
  }
}

/** Serverga yubormasdan rad etiladigan fayllarni ajratadi va sababini aytadi. */
export function acceptable(files: File[]): File[] {
  const good = files.filter(({ size }) => size > 0 && size <= FILE_MAX_BYTES);
  const bad = files.find((file) => !good.includes(file));
  if (bad) {
    // Papka ham bo'sh fayl bo'lib keladi
    const reason = bad.size > 0 ? FILE_TOO_LARGE : 'It is empty or a folder';
    toast.error(`Can’t upload “${bad.name}”. ${reason}`, { id: 'upload' });
  }
  return good;
}

/** Shu joydagi avvalgi yuklash o'rniga yangisini boshlaydi. */
export function startUpload(key: string, pageId: string, file: File, onDone: Job['onDone']): void {
  cancelUpload(key);
  const name = file.name.slice(-FILE_NAME_MAX);
  const renamed = name === file.name ? file : new File([file], name, { type: file.type });
  const transfer = { id: crypto.randomUUID(), pageId, file: renamed, sent: new Set<number>() };
  if (jobs.size === 0) window.addEventListener('beforeunload', warn);
  jobs.set(key, { transfer, onDone, stop: new AbortController() });
  useUploads.setState({ [key]: { name, percent: 0, error: null } });
  void run(key);
}

export const retryUpload = (key: string) => void run(key);

export function cancelUpload(key: string): void {
  jobs.get(key)?.stop.abort();
  if (jobs.has(key)) forget(key);
}
