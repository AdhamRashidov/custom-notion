import { randomUUID } from 'node:crypto';
import type { PageKind } from '@nova/shared';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';

export type PageState = {
  id: string;
  workspaceId: string;
  parentId: string | null;
  kind: PageKind;
  title: string;
  icon: string | null;
  position: string;
  createdBy: string | null;
  trashedAt: Date | null;
  trashedRootId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type NewPage = Pick<
  PageState,
  'workspaceId' | 'parentId' | 'kind' | 'title' | 'icon' | 'position' | 'createdBy'
>;

export const pageInTrashError = () =>
  new RuleViolationError('This page is in Trash. Restore it first');

/** Sahifaning o'qilgan holati va qoidalari. O'zgarishlarni PageRepository bevosita bazaga yozadi. */
export class Page {
  private constructor(readonly snapshot: Readonly<PageState>) {}

  static create(input: NewPage): Page {
    const now = new Date();
    return new Page({
      ...input,
      id: randomUUID(),
      trashedAt: null,
      trashedRootId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restoreFrom(state: PageState): Page {
    return new Page(state);
  }

  get isTrashed(): boolean {
    return this.snapshot.trashedAt !== null;
  }

  assertActive(): void {
    if (this.isTrashed) throw pageInTrashError();
  }

  /** Bola sahifa ota bilan birga tiklanadi, alohida emas. */
  assertTrashRoot(): void {
    if (this.snapshot.trashedRootId !== this.snapshot.id) {
      throw new RuleViolationError('Only a page that was itself moved to Trash can do this');
    }
  }
}
