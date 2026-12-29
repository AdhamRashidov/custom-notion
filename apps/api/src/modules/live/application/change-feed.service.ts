import { Inject, Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { type Change, Changes } from '../../../shared/application/changes.js';
import { describeError } from '../../../shared/database-error.js';
import { WorkspaceService } from '../../workspace/application/workspace.service.js';
import type { Peer } from '../domain/room.js';
import { RoomService } from './room.service.js';

type Watcher = { email: string; workspaceId: string | null };
type WorkspaceChange = Extract<Change, { workspaceId: string }>;

/** Boshqalar qilgan o'zgarishlarni ochiq oynalarga yetkazadi. */
@Injectable()
export class ChangeFeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ChangeFeedService.name);
  private readonly watchers = new Map<Peer, Watcher>();

  constructor(
    @Inject(Changes) private readonly changes: Changes,
    @Inject(RoomService) private readonly rooms: RoomService,
    @Inject(WorkspaceService) private readonly workspaces: WorkspaceService,
  ) {}

  onApplicationBootstrap(): void {
    this.changes.subscribe((event) => {
      if ('workspaceId' in event) void this.deliver(event);
      if ('notified' in event) this.notify(event.notified);
    });
  }

  async watch(peer: Peer, email: string, workspaceId: string | null): Promise<void> {
    const canWatch = workspaceId !== null && (await this.participates(peer, workspaceId));
    this.watchers.set(peer, { email, workspaceId: canWatch ? workspaceId : null });
  }

  unwatch(peer: Peer): void {
    this.watchers.delete(peer);
  }

  private notify(userId: string): void {
    for (const peer of this.watchers.keys()) {
      if (peer.person?.id !== userId) continue;
      peer.send({ type: 'changed', change: { kind: 'notifications' } });
    }
  }

  private async deliver({ workspaceId, change, emails = [] }: WorkspaceChange): Promise<void> {
    const invited = new Set(emails.map((email) => email.toLowerCase()));
    const watchers = [...this.watchers].filter(([, w]) => w.workspaceId === workspaceId);
    const audience = new Set([
      ...watchers.map(([peer]) => peer),
      ...this.rooms.peersIn(workspaceId),
      ...[...this.watchers]
        .filter(([, w]) => invited.has(w.email.toLowerCase()))
        .map(([peer]) => peer),
    ]);
    for (const peer of audience) peer.send({ type: 'changed', change });
    if (change.kind !== 'members' && change.kind !== 'access') return;
    // Chiqarilgan odam oxirgi xabarni oldi, endi bu workspace haqida eshitmaydi
    await Promise.all(watchers.map(([peer]) => this.recheck(peer)));
  }

  /** Baza javob bermasa kuzatuvchi qoladi: muddatli tekshiruv yana so'raydi. */
  async recheck(peer: Peer): Promise<void> {
    const watcher = this.watchers.get(peer);
    if (!watcher?.workspaceId) return;
    try {
      if (!(await this.participates(peer, watcher.workspaceId))) watcher.workspaceId = null;
    } catch (error) {
      this.logger.error(`A'zolik tekshirilmadi: ${describeError(error)}`);
    }
  }

  private async participates({ person }: Peer, workspaceId: string): Promise<boolean> {
    return (
      person !== null && (await this.workspaces.findParticipant(workspaceId, person.id)) !== null
    );
  }
}
