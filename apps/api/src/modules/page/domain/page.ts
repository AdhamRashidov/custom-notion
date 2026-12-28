import { randomUUID } from 'node:crypto';
import { RuleViolationError } from '../../../shared/domain/domain-error.js';

export type PageState = {
  id: string;
  workspaceId: string;
  parentId: string | null;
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
  'workspaceId' | 'parentId' | 'title' | 'icon' | 'position' | 'createdBy'
>;

/** Sahifa aggregate'i: holat faqat shu metodlar orqali o'zgaradi. */
export class Page {
  private constructor(private state: PageState) {}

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

  get snapshot(): Readonly<PageState> {
    return this.state;
  }

  get isTrashed(): boolean {
    return this.state.trashedAt !== null;
  }

  edit(changes: { title?: string; icon?: string | null }): void {
    this.assertActive();
    this.state = {
      ...this.state,
      title: changes.title ?? this.state.title,
      icon: changes.icon === undefined ? this.state.icon : changes.icon,
      updatedAt: new Date(),
    };
  }

  place(parentId: string | null, position: string): void {
    this.assertActive();
    this.state = { ...this.state, parentId, position };
  }

  assertActive(): void {
    if (this.isTrashed) throw new RuleViolationError('This page is in Trash. Restore it first');
  }

  /** Bola sahifa ota bilan birga tiklanadi, alohida emas. */
  assertTrashRoot(): void {
    if (this.state.trashedRootId !== this.state.id) {
      throw new RuleViolationError('Only a page that was itself moved to Trash can do this');
    }
  }
}
