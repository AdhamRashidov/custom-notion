import type { DragEvent } from 'react';
import { toast } from 'sonner';

// Fayl bloklari qo'shilgach olib tashlanadi: hozircha fayl jimgina yo'qolmasin
const explain = () => toast.info("Images and files can't be added yet", { id: 'files' });

/** Word va Excel matn bilan birga rasm ham beradi: matn bo'lsa oddiy joylashtirish ishlayveradi. */
export function rejectPastedFiles({
  event,
  defaultPasteHandler,
}: {
  event: ClipboardEvent;
  defaultPasteHandler: () => boolean | undefined;
}) {
  const data = event.clipboardData;
  const onlyFiles = data?.files.length && !data.types.some((type) => type.startsWith('text/'));
  if (!onlyFiles) return defaultPasteHandler();
  explain();
  return true;
}

/** Aks holda brauzer tashlangan faylni o'zi ochib yuboradi. */
export function rejectDroppedFiles(event: DragEvent) {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  event.stopPropagation();
  explain();
}
