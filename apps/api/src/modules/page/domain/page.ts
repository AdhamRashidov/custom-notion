import { randomUUID } from 'node:crypto';
import type { PageKind, WorkspaceAccess } from '@nova/shared';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';

export type PageState = {
  id: string;
  workspaceId: string;
  parentId: string | null;
  kind: PageKind;
  title: string;
  icon: string | null;
  cover: string | null;
  coverPosition: number;
  position: string;
  workspaceAccess: WorkspaceAccess | null;
  webAccess: boolean;
  createdBy: string | null;
  updatedBy: string | null;
  trashedAt: Date | null;
  trashedRootId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type NewPage = Pick<
  PageState,
  'workspaceId' | 'parentId' | 'kind' | 'title' | 'icon' | 'position' | 'createdBy'
> & { isPrivate: boolean };

export const pageInTrashError = () =>
  new RuleViolationError('This page is in Trash. Restore it first');

/** Sahifaning o'qilgan holati va qoidalari. O'zgarishlarni PageRepository bevosita bazaga yozadi. */
export class Page {
  private constructor(readonly snapshot: Readonly<PageState>) {}

  static create({ isPrivate, ...input }: NewPage): Page {
    const now = new Date();
    return new Page({
      ...input,
      id: randomUUID(),
      workspaceAccess: isPrivate ? 'none' : null,
      webAccess: false,
      cover: null,
      coverPosition: 50,
      updatedBy: input.createdBy,
      trashedAt: null,
      trashedRootId: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  /** Mazmuni o'sha, muallifi va vaqti yangi. Havola orqali ochiqlik nusxaga o'tmaydi. */
  copy(changes: Partial<PageState> & Pick<PageState, 'id' | 'createdBy'>): Page {
    const now = new Date();
    return new Page({
      ...this.snapshot,
      webAccess: false,
      updatedBy: changes.createdBy,
      createdAt: now,
      updatedAt: now,
      ...changes,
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
