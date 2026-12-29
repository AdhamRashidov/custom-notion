import type { ReminderChange } from './cell-effects.js';

export type ReminderKey = { pageId: string; propertyId: string };
export type DueReminder = ReminderKey & {
  remindAt: Date;
  /** Eslatmani qo'ygan odam */
  setBy: string | null;
  /** Qator turgan database; ildizga ko'chgan bo'lsa null */
  databaseId: string | null;
};

export abstract class ReminderRepository {
  /**
   * Katakdagi eslatmani yozadi yoki olib tashlaydi. Vaqti o'zgarmagan bo'lsa yuborilgani qayta
   * yuborilmaydi, o'tib ketgan vaqtga qo'yilgani esa umuman yuborilmaydi.
   */
  abstract save(pageId: string, change: ReminderChange, setBy: string, now: Date): Promise<void>;
  abstract removeColumn(databaseId: string, propertyId: string): Promise<void>;
  /** Vaqti kelgan, hali yuborilmaganlar. Trash'dagi sahifaniki tiklanguncha kutadi. */
  abstract due(now: Date, limit: number): Promise<ReminderKey[]>;
  /**
   * Yuborilgan deb belgilaydi va tranzaksiya oxirigacha qulflaydi. Boshqa jarayon olgan yoki shu orada
   * o'zgargan bo'lsa null: bitta eslatma ikki marta yuborilmaydi.
   */
  abstract take(key: ReminderKey, now: Date): Promise<DueReminder | null>;
}
