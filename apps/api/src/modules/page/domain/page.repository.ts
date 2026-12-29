import type { UpdatePageInput, WorkspaceAccess } from '@nova/shared';
import type { Sibling } from './ordering.js';
import type { Page } from './page.js';

export type GeneralAccess = { workspaceAccess?: WorkspaceAccess | null; webAccess?: boolean };

export abstract class PageRepository {
  /** Workspace daraxtini tranzaksiya oxirigacha qulflaydi: tartib va daraxt o'zgarishlari ketma-ket boradi. */
  abstract lockTree(workspaceId: string): Promise<void>;
  abstract find(id: string): Promise<Page | null>;
  /** Sahifaning o'zi, otasi va hokazo ildizgacha; sahifa topilmasa bo'sh. */
  abstract path(id: string): Promise<Page[]>;
  abstract listActive(workspaceId: string): Promise<Page[]>;
  /** Trash'dagilar ham: ularning huquqi otalaridan meros bo'lishi mumkin. */
  abstract listAll(workspaceId: string): Promise<Page[]>;
  /** Sahifa va uning ostidagi faol sahifalar, tartib bilan. */
  abstract activeSubtree(rootId: string): Promise<Page[]>;
  /** Trash'dagilar ham kiradi: ularning kaliti band, tiklanganda takrorlanmasligi kerak. */
  /** Trash'da shu ildiz bilan birga turgan sahifalar (o'zi ham). */
  abstract trashedWith(rootId: string): Promise<Page[]>;
  /** Trash'dagi sahifa ostidagilari bilan o'z ildizidan ajralib, Trash'da mustaqil bo'ladi. */
  abstract splitTrash(id: string): Promise<void>;
  abstract siblings(workspaceId: string, parentId: string | null): Promise<Sibling[]>;
  abstract isInSubtree(rootId: string, pageId: string): Promise<boolean>;
  abstract add(...pages: Page[]): Promise<void>;
  /** Shu sahifaga yuklangan tayyor rasmmi. */
  abstract hasImage(pageId: string, fileId: string): Promise<boolean>;
  /** Faqat berilgan maydonlarni yozadi; sahifa trash'da bo'lsa null. */
  abstract edit(id: string, changes: UpdatePageInput, updatedBy: string): Promise<Page | null>;
  /** Berilmagan maydonga tegmaydi. */
  abstract setAccess(id: string, access: GeneralAccess): Promise<void>;
  abstract place(id: string, parentId: string | null, position: string): Promise<void>;
  abstract renumber(siblings: Sibling[]): Promise<void>;
  abstract trashSubtree(rootId: string): Promise<void>;
  abstract restoreSubtree(rootId: string): Promise<void>;
  /** `rootId` bilan o'chirilgan sahifalar ostidagi, lekin undan oldin alohida o'chirilganlar. */
  abstract separatelyTrashedUnder(rootId: string): Promise<string[]>;
  /** Ostidagi barcha sahifalar bilan birga. */
  abstract remove(id: string): Promise<void>;
}
