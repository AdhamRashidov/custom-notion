import type { StoredFile } from './file.js';

export type NewFile = Pick<StoredFile, 'id' | 'pageId' | 'name' | 'size' | 'uploadedBy'>;

export abstract class FileRepository {
  /** Shu id band bo'lsa hech narsa o'zgarmaydi. */
  abstract add(file: NewFile): Promise<void>;
  abstract find(id: string): Promise<StoredFile | null>;
  /** `share` bo'laklarni yozadi, `update` esa yuklashni yakunlaydi: ular bir-birini kutadi. */
  abstract lock(id: string, mode: 'share' | 'update'): Promise<StoredFile | null>;
  abstract hasChunk(id: string, index: number): Promise<boolean>;
  abstract addChunk(id: string, index: number, data: Uint8Array): Promise<void>;
  abstract countChunks(id: string): Promise<number>;
  abstract readChunk(id: string, index: number): Promise<Uint8Array>;
  abstract finish(id: string, mime: string): Promise<void>;
  /** Tranzaksiya oxirigacha shu workspace'da boshqa yuklash boshlanmaydi. */
  abstract lockSpace(workspaceId: string): Promise<void>;
  /** Workspace band qilgan joy, tugallanmagan yuklashlar bilan. */
  abstract usedBytes(workspaceId: string): Promise<number>;
  /** Shu sahifalarga tegishli tugallangan fayllar; `ids` berilsa faqat ulardan. */
  abstract inPages(pageIds: string[], ids?: string[]): Promise<StoredFile[]>;
  /** Mazmunsiz nusxalar (eski id → yangi id); `assign` gacha tugallanmagan hisoblanadi. */
  abstract addCopies(copies: Map<string, string>, uploadedBy: string): Promise<void>;
  abstract copyChunks(id: string, copyId: string): Promise<void>;
  abstract assign(copies: { id: string; pageId: string }[]): Promise<void>;
  abstract removeUnfinished(startedBefore: Date): Promise<void>;
}
