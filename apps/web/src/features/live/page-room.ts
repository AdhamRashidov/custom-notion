import {
  type LiveMode,
  MAX_DOCUMENT_BYTES,
  type PersonHere,
  type Place,
  type ServerMessage,
} from '@nova/shared';
import * as Y from 'yjs';
import { fromBase64, toBase64 } from './bytes';
import { live } from './live-connection';
import { dropUnsent, findUnsent, keepUnsent } from './unsent-edits';

/** Sahifadan sahifaga o'tib qaytganda xona qayta ochilmaydi. */
const CLOSE_DELAY_MS = 2_000;
const RESEND_DELAY_MS = 1_000;
const KEEP_DELAY_MS = 1_000;
/** To'xtovsiz yozayotgan odamga boshqalarning ko'chirgan bloklari shundan kech ko'rinmaydi. */
const MAX_WAIT_MS = 1_500;
/** Hujjatga serverdan kelgan o'zgarish: qayta yuborilmaydi. */
export const REMOTE = 'remote';

type LastSave = { updatedAt: string; updatedBy: string | null };

export type RoomState = {
  /** `opening` da hujjat hali bo'sh, `gone` da esa sahifa yo'q yoki yopilgan */
  status: 'opening' | 'open' | 'gone';
  /** Huquq olib tashlansa hujjat yangisiga almashadi: rad etilgan tahrirlar ekranda qolmaydi */
  doc: Y.Doc;
  mode: LiveMode;
  people: PersonHere[];
  /** Matn oxirgi marta bazaga qachon va kim tomonidan yozilgan */
  lastSave: LastSave | null;
  /** Hujjat chegaradan oshdi, oxirgi tahrir saqlanmayapti */
  isTooLarge: boolean;
};

const EMPTY_STATE: Omit<RoomState, 'doc'> = {
  status: 'opening',
  mode: 'view',
  people: [],
  lastSave: null,
  isTooLarge: false,
};

/** O'zimiz qilgan, hali bazaga yozilgani tasdiqlanmagan tahrir. */
type Edit = {
  update: Uint8Array;
  /** `null` = yuborilmagan */
  seq: number | null;
  /** Matn emas, bloklar o'zgargan */
  isStructural: boolean;
  isAccepted: boolean;
};

export const changesBlocks = ({ changed }: Y.Transaction) =>
  [...changed.keys()].some((type) => !(type instanceof Y.XmlText));

/** Shu oynada ochiq sahifaning umumiy hujjati va undagi odamlar. */
export class PageRoom {
  private state: RoomState = { ...EMPTY_STATE, doc: this.createDoc() };
  private readonly listeners = new Set<() => void>();
  private stopListening: (() => void) | null = null;
  private closeTimer: number | undefined;
  private resendTimer: number | undefined;
  private keepTimer: number | undefined;
  private isJoined = false;
  private lastSeq = 0;
  private edits: Edit[] = [];
  /** Serverdan kelgan, lekin hali ko'rsatilmagan o'zgarishlar: `show` ga qarang */
  private held: { update: Uint8Array; isStructural: boolean }[] = [];
  private waitTimer: number | undefined;
  /** Begona o'zgarish ko'rsatilishidan oldin: muharrir ekrandagi oxirgi holatini o'qib oladi */
  beforeShow: (() => void) | null = null;
  /** Hajmi sababli rad etilganda serverda bor holat */
  private serverVector: Uint8Array | undefined;
  private restoredKeys: string[] = [];
  private place: Place | null = null;

  constructor(
    private readonly pageId: string,
    private readonly onClosed: () => void,
  ) {}

  getState = (): RoomState => this.state;

  /** Birinchi tinglovchi xonani ochadi; oxirgisi ketgach, hamma narsa saqlangan bo'lsa u yopiladi. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    window.clearTimeout(this.closeTimer);
    this.open();
    return () => {
      this.listeners.delete(listener);
      this.closeWhenIdle();
    };
  };

  /** Boshqalarga ko'rinadigan joyi. */
  moveTo(place: Place | null): void {
    const isSame =
      place?.blockId === this.place?.blockId && place?.isCursor === this.place?.isCursor;
    if (isSame) return;
    this.place = place;
    if (this.isJoined) live.send({ type: 'place', pageId: this.pageId, place });
  }

  get hasUnsaved(): boolean {
    return this.edits.length > 0;
  }

  /** Saqlanmaganini brauzerga yozadi. Joy yetmasa `false`. */
  keep = (): boolean => {
    window.clearTimeout(this.keepTimer);
    this.keepTimer = undefined;
    if (!this.hasUnsaved || !live.userId) return true;
    return keepUnsent(live.userId, this.pageId, this.merged());
  };

  /** Huquq qaytgan bo'lishi mumkin. */
  retry = (): void => {
    if (this.state.status === 'gone') this.join();
  };

  private open(): void {
    if (this.stopListening) return;
    this.stopListening = live.listen({
      onReady: () => this.join(),
      onLost: () => this.lose(),
      onMessage: (message) => this.receive(message),
    });
    if (live.isReady) this.join();
  }

  private closeWhenIdle(): void {
    if (this.listeners.size > 0) return;
    window.clearTimeout(this.closeTimer);
    this.closeTimer = window.setTimeout(() => {
      if (this.listeners.size > 0 || (this.hasUnsaved && this.state.status !== 'gone')) return;
      if (this.isJoined) live.send({ type: 'leave', pageId: this.pageId });
      this.stopListening?.();
      this.state.doc.destroy();
      this.onClosed();
    }, CLOSE_DELAY_MS);
  }

  private createDoc(): Y.Doc {
    const doc = new Y.Doc();
    doc.on('update', (update: Uint8Array, origin: unknown, _doc: Y.Doc, change: Y.Transaction) => {
      if (origin !== REMOTE) this.edited(update, changesBlocks(change));
    });
    return doc;
  }

  private join(): void {
    this.restore();
    const vector = toBase64(Y.encodeStateVector(this.state.doc));
    live.send({ type: 'join', pageId: this.pageId, vector });
  }

  /** Avval yetib bormagan tahrirlar hujjatga qaytadi; server tasdiqlagach brauzerdan o'chadi. */
  private restore(): void {
    if (!live.userId || this.state.status === 'open') return;
    const unsent = findUnsent(live.userId, this.pageId);
    for (const [, update] of unsent) {
      Y.applyUpdate(this.state.doc, update, REMOTE);
      this.edits.push({ update, seq: null, isStructural: true, isAccepted: false });
    }
    this.restoredKeys = unsent.map(([key]) => key);
  }

  private lose(): void {
    this.isJoined = false;
    for (const edit of this.edits) Object.assign(edit, { seq: null, isAccepted: false });
    this.update({ people: [] });
  }

  private receive(message: ServerMessage): void {
    if (!('pageId' in message) || message.pageId !== this.pageId) return;
    switch (message.type) {
      case 'joined':
        this.isJoined = true;
        this.setMode(message.mode);
        if (!this.isJoined) return; // tahrirlar tashlandi, hujjat qaytadan so'raldi
        this.serverVector = fromBase64(message.vector);
        this.returnMissing(this.serverVector);
        this.held.push({ update: fromBase64(message.update), isStructural: true });
        this.sendAll();
        this.show();
        if (this.place) live.send({ type: 'place', pageId: this.pageId, place: this.place });
        return;
      case 'edit':
        this.held.push({
          update: fromBase64(message.update),
          isStructural: message.isStructural,
        });
        return this.show();
      case 'accepted':
        for (const edit of this.edits) {
          if (edit.seq !== null && edit.seq <= message.seq) edit.isAccepted = true;
        }
        if (message.update) {
          this.held.push({ update: fromBase64(message.update), isStructural: true });
        }
        return this.show();
      case 'saved':
        return this.confirm(message.seq, message);
      case 'refused':
        if (message.reason === 'mode') return this.postpone(message.seq);
        this.serverVector = fromBase64(message.vector);
        return this.refuse();
      case 'mode':
        this.setMode(message.mode);
        this.sendAll();
        return this.show();
      case 'people':
        return this.update({ people: message.people });
      case 'gone':
        this.isJoined = false;
        return this.update({ status: 'gone', people: [] });
    }
  }

  /**
   * Bir blokni ikki kishi o'zgartirsa qanday birlashishini server hal qiladi (`mergeUpdate`). Javobi
   * kelguncha begona o'zgarish kutadi va qaror bilan birga qo'llanadi: ikkilangan yoki buzuq blok bir
   * lahza ham ko'rinmaydi, ko'chirilgan blokka yozayotgan odamning harflari o'rnini almashtirmaydi.
   */
  private show(isLate = false): void {
    if (this.held.length === 0) return;
    if (this.canSend && !this.state.isTooLarge) {
      const waiting = this.edits.filter(({ isAccepted }) => !isAccepted);
      if (waiting.some(({ isStructural }) => isStructural)) return;
      if (waiting.length > 0 && !isLate && this.held.some(({ isStructural }) => isStructural)) {
        this.waitTimer ??= window.setTimeout(() => {
          this.waitTimer = undefined;
          this.show(true);
        }, MAX_WAIT_MS);
        return;
      }
    }
    window.clearTimeout(this.waitTimer);
    this.waitTimer = undefined;
    this.beforeShow?.();
    const { doc } = this.state;
    doc.transact(() => {
      for (const { update } of this.held.splice(0)) Y.applyUpdate(doc, update, REMOTE);
    }, REMOTE);
    if (this.isJoined && this.state.status !== 'open') this.update({ status: 'open' });
  }

  private setMode(mode: LiveMode): void {
    this.update({ mode });
    if (mode === 'view' && this.hasUnsaved) this.discard();
  }

  /** Endi yozishga huquqi yo'q: qabul qilinmaydigan tahrirlar tashlanib, serverdagi holat ochiladi. */
  private discard(): void {
    if (live.userId) dropUnsent(live.userId, this.pageId, this.restoredKeys);
    this.isJoined = false;
    this.edits = [];
    this.held = [];
    this.update({ doc: this.createDoc(), status: 'opening', isTooLarge: false });
    this.join();
  }

  private get canSend(): boolean {
    return this.isJoined && this.state.mode === 'edit';
  }

  private edited(update: Uint8Array, isStructural: boolean): void {
    if (this.state.mode === 'view') return; // muharrirning o'z tartiblashi, foydalanuvchi yozmagan
    const edit: Edit = { update, seq: null, isStructural, isAccepted: false };
    this.edits.push(edit);
    if (this.canSend && !this.state.isTooLarge) return this.send(edit);
    // Ulanish yo'q: brauzer kutilmaganda yopilsa ham matn qoladi
    this.keepTimer ??= window.setTimeout(this.keep, KEEP_DELAY_MS);
    if (this.canSend) this.resendTimer ??= window.setTimeout(this.resend, RESEND_DELAY_MS);
  }

  /** Hujjat katta edi: ortiqchasi o'chirilgan bo'lsa endi sig'adi. */
  private resend = (): void => {
    this.edits = [this.difference()];
    this.sendAll();
  };

  /** Yuborilmaganlarning hammasi bitta tahrir bo'lib ketadi. */
  private sendAll(): void {
    window.clearTimeout(this.resendTimer);
    this.resendTimer = undefined;
    if (!this.canSend || !this.edits.some(({ seq }) => seq === null)) return;
    const edit = { update: this.merged(), seq: null, isStructural: true, isAccepted: false };
    this.edits = [edit];
    this.send(edit);
  }

  /** Sahifa Trash'da ekan: matn saqlanib turadi va tiklangach yuboriladi. */
  private postpone(seq: number): void {
    // Keyingilari shunga tayanadi, shuning uchun hammasi birga qayta ketadi
    for (const edit of this.edits) if (!edit.isAccepted || edit.seq! >= seq) edit.seq = null;
    this.sendAll();
  }

  /** Hujjat chegaradan oshdi: ortiqchasi o'chirilguncha yuborilmaydi. */
  private refuse(): void {
    this.edits = [this.difference()];
    this.update({ isTooLarge: true });
    this.show();
  }

  private send(edit: Edit): void {
    if (edit.update.length > MAX_DOCUMENT_BYTES) return this.refuse();
    edit.seq = ++this.lastSeq;
    const { pageId } = this;
    live.send({ type: 'edit', pageId, seq: edit.seq, update: toBase64(edit.update) });
  }

  private merged(): Uint8Array {
    return Y.mergeUpdates(this.edits.map(({ update }) => update));
  }

  /** Server kutilmaganda to'xtab, boshqalarning yozilmagan tahririni yo'qotgan bo'lsa, u bizda bor. */
  private returnMissing(vector: Uint8Array): void {
    const { doc } = this.state;
    const known = Y.decodeStateVector(vector);
    const mine = Y.decodeStateVector(Y.encodeStateVector(doc));
    const isMissing = [...mine].some(
      ([client, clock]) => client !== doc.clientID && clock > (known.get(client) ?? 0),
    );
    if (isMissing && this.canSend) this.edits.push(this.difference(vector));
  }

  /** O'chirilgan matnsiz: bekor qilish tarixi uni xotirada ushlab turadi. */
  private difference(since?: Uint8Array): Edit {
    this.serverVector = since ?? this.serverVector;
    const doc = new Y.Doc();
    Y.applyUpdate(doc, Y.encodeStateAsUpdate(this.state.doc));
    const update = Y.encodeStateAsUpdate(doc, this.serverVector);
    return { update, seq: null, isStructural: true, isAccepted: false };
  }

  private confirm(seq: number, { updatedAt, updatedBy }: LastSave): void {
    this.edits = this.edits.filter((edit) => !edit.isAccepted || edit.seq! > seq);
    this.update({ lastSave: { updatedAt, updatedBy } });
    if (this.hasUnsaved) return;
    this.update({ isTooLarge: false });
    window.clearTimeout(this.keepTimer);
    this.keepTimer = undefined;
    if (live.userId) dropUnsent(live.userId, this.pageId, this.restoredKeys);
    this.restoredKeys = [];
    this.closeWhenIdle();
  }

  private update(changes: Partial<RoomState>): void {
    this.state = { ...this.state, ...changes };
    this.listeners.forEach((listener) => listener());
  }
}
