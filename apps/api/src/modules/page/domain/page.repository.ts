import type { Sibling } from './ordering.js';
import type { Page } from './page.js';

export type PageView = { page: Page; isFavorite: boolean };

export abstract class PageRepository {
  /** Workspace daraxtini tranzaksiya oxirigacha qulflaydi: tartib va daraxt o'zgarishlari ketma-ket boradi. */
  abstract lockTree(workspaceId: string): Promise<void>;
  abstract find(id: string): Promise<Page | null>;
  abstract listActive(workspaceId: string, userId: string): Promise<PageView[]>;
  /** Trash ro'yxatida ko'rinadigan (o'zi o'chirilgan) sahifalar. */
  abstract listTrashRoots(workspaceId: string): Promise<Page[]>;
  /** Trash'dagilar ham kiradi: ularning kaliti band, tiklanganda takrorlanmasligi kerak. */
  abstract siblings(workspaceId: string, parentId: string | null): Promise<Sibling[]>;
  abstract isInSubtree(rootId: string, pageId: string): Promise<boolean>;
  abstract add(page: Page): Promise<void>;
  abstract save(page: Page): Promise<void>;
  abstract trashSubtree(rootId: string): Promise<void>;
  abstract restoreSubtree(rootId: string): Promise<void>;
  abstract remove(id: string): Promise<void>;
  abstract isFavorite(pageId: string, userId: string): Promise<boolean>;
  abstract setFavorite(pageId: string, userId: string, favorite: boolean): Promise<void>;
}
