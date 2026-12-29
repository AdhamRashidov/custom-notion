import { type FocusEvent, useState } from 'react';

/** Karta ichida tahrirlash fokus kartadan (va u ochgan oynadan) chiqquncha davom etadi. */
export function useCardEditing(isNaming: boolean, onNamed: () => void) {
  const [isEditing, setIsEditing] = useState(isNaming);
  const finish = () => {
    setIsEditing(false);
    if (isNaming) onNamed();
  };
  const onBlur = ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
    if (!isEditing) return;
    const isInside =
      currentTarget.contains(relatedTarget) ||
      relatedTarget?.closest('[data-slot="popover-content"]');
    if (!isInside) finish();
  };
  return { isEditing, startEditing: () => setIsEditing(true), finish, onBlur };
}
