import { z } from 'zod';

/** Brauzer va server orasidagi doimiy ulanish (WebSocket). Yjs o'zgarishlari base64 ko'rinishida yuboriladi. */
export const LIVE_PATH = '/api/v1/live';
/** Sahifa bloklari Yjs hujjatining shu bo'lagida turadi. */
export const CONTENT_FRAGMENT = 'content';

/** Hujjat hajmi chegarasi. Undan keyin faqat mayda tahrirlar o'tadi: matnni o'chirish mumkin bo'lib qolsin. */
export const MAX_DOCUMENT_BYTES = 5_000_000;

/** Server ulanishni yopganda: sessiya tugagan, qayta ulanish foydasiz. */
export const LIVE_SIGNED_OUT = 4401;

/** Odam sahifaning qaysi blokida; `isCursor: false` = faqat o'qiyapti, shu blok uning ekranida. */
const placeSchema = z.object({ blockId: z.string().min(1).max(100), isCursor: z.boolean() });
export type Place = z.output<typeof placeSchema>;

const pageId = z.uuid();
const bytes = z.string();

export const clientMessageSchema = z.discriminatedUnion('type', [
  /** Birinchi xabar. `userId`: shu oyna bog'langan hisob, `null` = kirmagan odam. */
  z.object({
    type: z.literal('hello'),
    userId: z.uuid().nullable(),
    workspaceId: z.uuid().nullable(),
  }),
  /** Ulanish tirikligini tekshiradi */
  z.object({ type: z.literal('ping') }),
  /** `vector`: brauzerda allaqachon bor holat; server faqat yetishmaganini yuboradi. */
  z.object({ type: z.literal('join'), pageId, vector: bytes }),
  z.object({ type: z.literal('leave'), pageId }),
  /** Javobi: darrov `accepted` yoki `refused`, bazaga yozilgach `saved` */
  z.object({ type: z.literal('edit'), pageId, seq: z.int().positive(), update: bytes }),
  z.object({ type: z.literal('place'), pageId, place: placeSchema.nullable() }),
]);
export type ClientMessage = z.output<typeof clientMessageSchema>;

/** `frozen`: yozishga huquqi bor, lekin sahifa Trash'da. */
export type LiveMode = 'edit' | 'view' | 'frozen';

/** Sahifani ochib turgan oyna; bir odamda bir nechta bo'lishi mumkin. */
export type PersonHere = { id: string; userId: string; name: string; place: Place | null };

/** Nima o'zgardi: brauzer shunga tegishli ma'lumotni qayta oladi, qiymatlarning o'zi yuborilmaydi. */
export type LiveChange =
  | { kind: 'pages' }
  | { kind: 'access' }
  | { kind: 'members' }
  | { kind: 'database'; databaseId: string }
  | { kind: 'notifications' };

export type ServerMessage =
  | { type: 'ready' }
  | { type: 'pong' }
  | {
      type: 'joined';
      pageId: string;
      mode: LiveMode;
      update: string;
      vector: string;
    }
  /** Boshqa odamning tahriri. `isStructural`: matn emas, bloklar o'zgargan */
  | { type: 'edit'; pageId: string; update: string; isStructural: boolean }
  /** O'z tahririmiz qabul qilindi; `update`: birlashtirishda server qo'shgan o'zgarish */
  | { type: 'accepted'; pageId: string; seq: number; update: string | null }
  /** `seq` gacha yuborilgan hamma narsa bazada */
  | { type: 'saved'; pageId: string; seq: number; updatedAt: string; updatedBy: string | null }
  /** O'zgarish qabul qilinmadi: huquqi yo'q yoki sahifa Trash'da (`mode`), hujjat katta (`size`) */
  | { type: 'refused'; pageId: string; seq: number; reason: 'mode' | 'size'; vector: string }
  | { type: 'mode'; pageId: string; mode: LiveMode }
  | { type: 'people'; pageId: string; people: PersonHere[] }
  /** Sahifa yo'q yoki endi ko'rinmaydi */
  | { type: 'gone'; pageId: string }
  | { type: 'changed'; change: LiveChange };
