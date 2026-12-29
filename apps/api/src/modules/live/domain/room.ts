import {
  type ClientMessage,
  type LiveMode,
  MAX_DOCUMENT_BYTES,
  type PersonHere,
  type Place,
  type ServerMessage,
} from '@nova/shared';
import * as Y from 'yjs';
import { type Merged, mergeUpdate } from './merge.js';

const SMALL_UPDATE_BYTES = 2_000;
/** O'chirilgan matn shu hajmgacha saqlanadi: uzilib qolgan odamning tahriri unga yozilgan bo'lishi mumkin. */
const COMPACT_AT_BYTES = 1_000_000;

export type Person = { id: string; name: string };

/** Sahifani ochgan bitta oyna. */
export interface Peer {
  readonly id: string;
  /** `null` = kirmagan odam */
  readonly person: Person | null;
  send(message: ServerMessage): void;
}

type Seat = { mode: LiveMode; viaWeb: boolean; seq: number; place: Place | null };
export type Edit = Pick<Extract<ClientMessage, { type: 'edit' }>, 'seq' | 'update'>;
export type Admission = Pick<Seat, 'mode' | 'viaWeb'>;

/** Yozish uchun olingan holat va u qamrab olgan tahrirlar. */
export type Snapshot = {
  state: Uint8Array;
  version: number;
  edits: number;
  /** Oxirgi tahrir egasi */
  editedBy: string | null;
  seqs: Map<Peer, number>;
};

/** Hujjatning o'chirilgan matnsiz holati. */
function compact(state: Uint8Array): Uint8Array {
  const doc = new Y.Doc();
  Y.applyUpdate(doc, state);
  return Y.encodeStateAsUpdate(doc);
}

const encode = (data: Uint8Array) => Buffer.from(data).toString('base64');
const decode = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));

/** Bir sahifani birga ochgan oynalar va ularning umumiy hujjati. Baza va tarmoqni bilmaydi. */
export class Room {
  private doc = new Y.Doc({ gc: false });
  private readonly seats = new Map<Peer, Seat>();
  private size: number;
  /** Oxirgi yozilgan holat va undan keyingi tahrirlar: buzuq tahrirdan keyin hujjat shulardan tiklanadi */
  private base: Uint8Array;
  private recent: Uint8Array[] = [];
  /** Yangi kirganlarga yuboriladigan holat, keyingi tahrirgacha */
  private shareable: Uint8Array | null = null;
  private compactAt = COMPACT_AT_BYTES;
  /** Qabul qilingan va bazaga yozilgan tahrirlar soni */
  private edits = 0;
  private savedEdits = 0;
  private editedBy: string | null = null;

  constructor(
    readonly pageId: string,
    readonly workspaceId: string,
    state: Uint8Array,
    private version: number,
  ) {
    Y.applyUpdate(this.doc, state);
    this.base = state;
    this.size = state.length;
  }

  get peers(): Peer[] {
    return [...this.seats.keys()];
  }
  get isEmpty(): boolean {
    return this.seats.size === 0;
  }
  get isSaved(): boolean {
    return this.edits === this.savedEdits;
  }

  /** `known`: oynada allaqachon bor holat. Buzuq bo'lsa xato chiqadi va odam kiritilmaydi. */
  join(peer: Peer, admission: Admission, known: string): void {
    const { pageId } = this;
    // Sahifadan o'chirilgan matn begonaga ham, a'zoga ham yuborilmaydi
    this.shareable ??= compact(Y.encodeStateAsUpdate(this.doc));
    const update = encode(
      Y.diffUpdate(this.shareable, known ? decode(known) : new Uint8Array([0])),
    );
    this.seats.set(peer, { ...admission, seq: 0, place: null });
    peer.send({ type: 'joined', pageId, mode: admission.mode, update, vector: this.vector() });
    this.announcePeople();
  }

  leave(peer: Peer): void {
    if (this.seats.delete(peer)) this.announcePeople();
  }

  /** Huquqi o'zgargan odam. */
  admit(peer: Peer, { mode, viaWeb }: Admission): void {
    const seat = this.seats.get(peer);
    if (!seat || (seat.mode === mode && seat.viaWeb === viaWeb)) return;
    Object.assign(seat, { mode, viaWeb });
    peer.send({ type: 'mode', pageId: this.pageId, mode });
    this.announcePeople();
  }

  expel(peer: Peer): void {
    if (!this.seats.has(peer)) return;
    peer.send({ type: 'gone', pageId: this.pageId });
    this.leave(peer);
  }

  /** O'zgarish hammaga tarqaldimi. Buzuq ma'lumot xato chiqaradi, hujjat esa avvalgidek qoladi. */
  edit(peer: Peer, { seq, update }: Edit): boolean {
    const seat = this.seats.get(peer);
    if (!seat) return false;
    const data = decode(update);
    const isTooLarge =
      this.size + data.length > MAX_DOCUMENT_BYTES && data.length > SMALL_UPDATE_BYTES;
    const { pageId } = this;
    if (seat.mode !== 'edit' || isTooLarge) {
      const reason = isTooLarge && seat.mode === 'edit' ? 'size' : 'mode';
      peer.send({ type: 'refused', pageId, seq, reason, vector: this.vector() });
      return false;
    }
    const { added, isStructural } = this.merge(data);
    this.size += data.length;
    this.edits++;
    this.editedBy = peer.person?.id ?? null;
    seat.seq = seq;
    peer.send({ type: 'accepted', pageId, seq, update: added && encode(added) });
    this.relay(added ? Y.mergeUpdates([data, added]) : data, isStructural, peer);
    return true;
  }

  moveTo(peer: Peer, place: Place | null): void {
    const seat = this.seats.get(peer);
    if (!seat) return;
    seat.place = place;
    this.announcePeople();
  }

  snapshot(): Snapshot {
    const state = this.encodeState();
    const seqs = new Map([...this.seats].map(([peer, { seq }]) => [peer, seq]));
    const { version, edits, editedBy } = this;
    return { state, version, edits, editedBy, seqs };
  }

  /** Snapshot bazaga yozildi. Unga boshqa jarayonning tahrirlari qo'shilgan bo'lsa, ular ham tarqaladi. */
  saved(
    { state, version, edits, editedBy: updatedBy, seqs }: Snapshot,
    stored: { state: Uint8Array; version: number; updatedAt: Date },
  ): void {
    const { pageId } = this;
    if (stored.version !== version + 1) {
      const missing = Y.diffUpdate(stored.state, Y.encodeStateVectorFromUpdate(state));
      Y.applyUpdate(this.doc, missing);
      this.recent.push(missing);
      this.shareable = null;
      this.relay(missing, true);
    }
    this.version = stored.version;
    this.savedEdits = edits;
    const updatedAt = stored.updatedAt.toISOString();
    for (const [peer, seq] of seqs) {
      if (this.seats.has(peer)) peer.send({ type: 'saved', pageId, seq, updatedAt, updatedBy });
    }
  }

  private merge(data: Uint8Array): Merged {
    this.shareable = null;
    try {
      const merged = mergeUpdate(this.doc, data);
      this.recent.push(data);
      if (merged.added) this.recent.push(merged.added);
      return merged;
    } catch (error) {
      this.doc = new Y.Doc({ gc: false });
      for (const update of [this.base, ...this.recent]) Y.applyUpdate(this.doc, update);
      throw error;
    }
  }

  private encodeState(): Uint8Array {
    let state = Y.encodeStateAsUpdate(this.doc);
    if (state.length > this.compactAt) {
      state = compact(state);
      this.doc = new Y.Doc({ gc: false });
      Y.applyUpdate(this.doc, state);
      this.compactAt = Math.max(COMPACT_AT_BYTES, state.length * 2);
    }
    this.size = state.length;
    this.base = state;
    this.recent = [];
    return state;
  }

  private vector(): string {
    return encode(Y.encodeStateVector(this.doc));
  }

  private relay(data: Uint8Array, isStructural: boolean, author?: Peer): void {
    const update = encode(data);
    const message: ServerMessage = { type: 'edit', pageId: this.pageId, update, isStructural };
    for (const peer of this.seats.keys()) if (peer !== author) peer.send(message);
  }

  /** Havola orqali o'qiyotganlar boshqalarni ko'rmaydi va o'zlari ham ko'rinmaydi. */
  private announcePeople(): void {
    const insiders = [...this.seats].filter(([, { viaWeb }]) => !viaWeb);
    const people = insiders.flatMap(([{ id, person }, { place }]): PersonHere[] =>
      person ? [{ id, userId: person.id, name: person.name, place }] : [],
    );
    for (const [peer] of insiders) {
      const others = people.filter(({ id }) => id !== peer.id);
      peer.send({ type: 'people', pageId: this.pageId, people: others });
    }
  }
}
