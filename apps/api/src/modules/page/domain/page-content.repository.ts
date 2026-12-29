/** Yjs hujjatining to'liq holati. `version` har yozishda oshadi. */
export type StoredContent = { state: Uint8Array; version: number };
export type SavedContent = StoredContent & { updatedAt: Date };

export abstract class PageContentRepository {
  /** Hali yozilmagan sahifa uchun ham boshlang'ich hujjat qaytadi (`version: 0`), u doim bir xil. */
  abstract load(pageId: string): Promise<StoredContent>;
  /**
   * Bazadagi versiya `version` dan farq qilsa (boshqa jarayon yozgan), ikkalasi birlashtiriladi.
   * Sahifa butunlay o'chirilgan bo'lsa null.
   */
  abstract save(
    pageId: string,
    content: StoredContent,
    editedBy: string | null,
  ): Promise<SavedContent | null>;
  /** Hech ochilmagan sahifalar natijada bo'lmaydi. */
  abstract loadMany(pageIds: string[]): Promise<Map<string, Uint8Array>>;
  /** Yangi yaratilgan sahifalarning matni. */
  abstract addMany(states: Map<string, Uint8Array>): Promise<void>;
}
