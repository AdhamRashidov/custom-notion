import { type DragEvent, useState } from 'react';

type Target = { id: string; after: boolean };

/**
 * Qatorlarni tutqichidan sudrab ko'chirish. `ids` ekrandagi tartib; `onMove` ga qaysi qatordan keyin
 * tushgani beriladi (null = eng tepaga).
 */
export function useRowDrag(ids: string[], onMove: (id: string, afterId: string | null) => void) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<Target | null>(null);
  const reset = () => {
    setDragged(null);
    setTarget(null);
  };

  const handleProps = (id: string) => ({
    draggable: true,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      setDragged(id);
      event.dataTransfer.effectAllowed = 'move';
      const row = event.currentTarget.closest('[role="row"]');
      if (row) event.dataTransfer.setDragImage(row, 0, 0);
    },
    onDragEnd: reset,
  });

  const rowProps = (id: string) => ({
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!dragged) return;
      event.preventDefault();
      const { top, height } = event.currentTarget.getBoundingClientRect();
      const after = event.clientY > top + height / 2;
      if (target?.id !== id || target.after !== after) setTarget({ id, after });
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!dragged || !target) return;
      event.preventDefault();
      const others = ids.filter((other) => other !== dragged);
      const index = others.indexOf(target.id) + (target.after ? 1 : 0);
      if (target.id !== dragged) onMove(dragged, others[index - 1] ?? null);
      reset();
    },
  });

  /** Tushadigan joy chizig'i: qatorning tepasida yoki pastida. */
  const markerOf = (id: string) =>
    target?.id === id && dragged !== id ? (target.after ? 'after' : 'before') : undefined;

  return { handleProps, rowProps, markerOf };
}
