import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Place } from '@nova/shared';
import { Changes } from '../../../shared/application/changes.js';
import { describeError } from '../../../shared/database-error.js';
import { DomainError } from '../../../shared/domain/domain-error.js';
import { PageContentService } from '../../page/application/page-content.service.js';
import { type Edit, type Peer, type Person, Room } from '../domain/room.js';

export type { Peer, Person };

/** Birinchi tahrirdan keyin shuncha kutib yoziladi: ketma-ket harflar bitta yozuvga yig'iladi. */
const SAVE_DELAY_MS = 500;
const RETRY_DELAY_MS = 2_000;

/** Ochiq sahifalar: kim qaysi birida, matn bazaga qachon yoziladi. */
@Injectable()
export class RoomService implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(RoomService.name);
  private readonly rooms = new Map<string, Room>();
  private readonly opening = new Map<string, Promise<Room>>();
  private readonly saving = new Map<Room, Promise<void>>();
  private readonly timers = new Map<Room, NodeJS.Timeout>();

  constructor(
    @Inject(PageContentService) private readonly contents: PageContentService,
    @Inject(Changes) private readonly changes: Changes,
  ) {}

  onApplicationBootstrap(): void {
    this.contents.onFlush((pageIds) =>
      Promise.all(pageIds.flatMap((id) => this.rooms.get(id) ?? []).map((room) => this.save(room))),
    );
    this.changes.subscribe((event) => {
      if (!('change' in event)) return;
      const { kind } = event.change;
      if (kind !== 'access' && kind !== 'members') return;
      for (const room of this.rooms.values()) {
        if (room.workspaceId === event.workspaceId) void this.recheckRoom(room);
      }
    });
  }

  /** Server to'xtayotganda yozilmagan tahrir qolmaydi. */
  async beforeApplicationShutdown(): Promise<void> {
    await Promise.all([...this.rooms.values()].map((room) => this.save(room)));
  }

  async join(peer: Peer, pageId: string, vector: string): Promise<void> {
    try {
      const access = await this.contents.access(pageId, peer.person?.id ?? null);
      const room = await this.open(pageId, access.workspaceId);
      room.join(peer, access, vector);
      // Xona ochilayotganda huquq o'zgargan bo'lishi mumkin
      await this.recheck(room, peer);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      peer.send({ type: 'gone', pageId });
    } finally {
      this.release(this.rooms.get(pageId));
    }
  }

  leave(peer: Peer, pageId: string): void {
    const room = this.rooms.get(pageId);
    room?.leave(peer);
    this.release(room);
  }

  leaveAll(peer: Peer): void {
    for (const pageId of this.rooms.keys()) this.leave(peer, pageId);
  }

  edit(peer: Peer, pageId: string, edit: Edit): void {
    const room = this.rooms.get(pageId);
    if (room?.edit(peer, edit)) this.scheduleSave(room, SAVE_DELAY_MS);
  }

  place(peer: Peer, pageId: string, place: Place | null): void {
    this.rooms.get(pageId)?.moveTo(peer, place);
  }

  /** Workspace sahifalarini hozir ochib turganlar, jumladan havola orqali o'qiyotganlar. */
  peersIn(workspaceId: string): Peer[] {
    return [...this.rooms.values()]
      .filter((room) => room.workspaceId === workspaceId)
      .flatMap((room) => room.peers);
  }

  /** Muddatli tekshiruv: biror o'zgarish xabari yetib kelmagan bo'lsa ham huquq uzoq eskirmaydi. */
  async recheckAll(peer: Peer): Promise<void> {
    for (const room of this.rooms.values()) {
      if (room.peers.includes(peer)) await this.recheck(room, peer);
    }
  }

  private async recheckRoom(room: Room): Promise<void> {
    await Promise.all(room.peers.map((peer) => this.recheck(room, peer)));
  }

  private async recheck(room: Room, peer: Peer): Promise<void> {
    try {
      room.admit(peer, await this.contents.access(room.pageId, peer.person?.id ?? null));
    } catch (error) {
      if (!(error instanceof DomainError)) {
        // Baza vaqtincha javob bermadi: keyingi muddatli tekshiruv hal qiladi
        return this.logger.error(`Huquq tekshirilmadi: ${describeError(error)}`);
      }
      room.expel(peer);
      this.release(room);
    }
  }

  private async open(pageId: string, workspaceId: string): Promise<Room> {
    const open = this.rooms.get(pageId);
    if (open) return open;
    const opening = this.opening.get(pageId) ?? this.load(pageId, workspaceId);
    this.opening.set(pageId, opening);
    await opening.finally(() => this.opening.delete(pageId));
    // Kutib turganda xona yopilib ulgurgan bo'lishi mumkin: eskisiga kirgan odam yolg'iz qolardi
    return this.open(pageId, workspaceId);
  }

  private async load(pageId: string, workspaceId: string): Promise<Room> {
    const { state, version } = await this.contents.load(pageId);
    const room = new Room(pageId, workspaceId, state, version);
    this.rooms.set(pageId, room);
    return room;
  }

  /** Hamma chiqib ketgan va matni yozilgan xona xotirada turmaydi. */
  private release(room: Room | undefined): void {
    if (!room?.isEmpty || !room.isSaved || this.saving.has(room)) return;
    this.rooms.delete(room.pageId);
  }

  private scheduleSave(room: Room, delay: number): void {
    if (this.timers.has(room)) return;
    this.timers.set(
      room,
      setTimeout(() => void this.save(room), delay),
    );
  }

  /** Bir xonaning yozuvlari ketma-ket boradi. Yozib bo'lmasa matn xotirada turadi va qayta uriniladi. */
  private async save(room: Room): Promise<void> {
    clearTimeout(this.timers.get(room));
    this.timers.delete(room);
    while (this.saving.has(room)) await this.saving.get(room);
    if (room.isSaved) return this.release(room);
    const saving = this.write(room);
    this.saving.set(room, saving);
    await saving;
    this.saving.delete(room);
    this.release(room);
  }

  private async write(room: Room): Promise<void> {
    const snapshot = room.snapshot();
    try {
      const stored = await this.contents.save(room.pageId, snapshot, snapshot.editedBy);
      if (stored) room.saved(snapshot, stored);
      else this.discard(room);
    } catch (error) {
      this.logger.error(`Sahifa yozilmadi (${room.pageId}): ${describeError(error)}`);
      this.scheduleSave(room, RETRY_DELAY_MS);
    }
  }

  /** Sahifa butunlay o'chirilgan. */
  private discard(room: Room): void {
    room.peers.forEach((peer) => room.expel(peer));
    this.rooms.delete(room.pageId);
  }
}
