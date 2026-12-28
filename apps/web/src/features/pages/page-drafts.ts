import type { PageDto, UpdatePageInput } from '@nova/shared';
import { create } from 'zustand';

type Drafts = Record<string, UpdatePageInput>;

/** Serverga hali yetib bormagan tahrirlar. Ro'yxat qayta yuklansa ham ular ustun turadi. */
export const useDrafts = create<Drafts>(() => ({}));

export const withDraft = (page: PageDto, drafts: Drafts): PageDto =>
  drafts[page.id] ? { ...page, ...drafts[page.id] } : page;

export function editDraft(id: string, changes: UpdatePageInput) {
  useDrafts.setState((drafts) => ({ [id]: { ...drafts[id], ...changes } }));
}

/** Saqlangan qiymatlarni olib tashlaydi; so'rov ketayotganda yozilgan yangisi qoladi. */
export function settleDraft(id: string, saved: UpdatePageInput) {
  useDrafts.setState(({ [id]: draft = {}, ...others }) => {
    const unsaved = Object.entries(draft).filter(
      ([field, value]) => saved[field as keyof UpdatePageInput] !== value,
    );
    return unsaved.length ? { ...others, [id]: Object.fromEntries(unsaved) } : others;
  }, true);
}
