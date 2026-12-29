import { Inject, Injectable } from '@nestjs/common';
import type { LiveChange } from '@nova/shared';
import { UnitOfWork } from './unit-of-work.js';

export type Change =
  /** `emails`: workspace'ni hali ochmagan, lekin xabar topishi kerak bo'lgan odamlar */
  | { workspaceId: string; change: LiveChange; emails?: string[] }
  /** Inbox'i o'zgargan odam: xabar faqat uning oynalariga boradi */
  | { notified: string }
  /** Sessiyalari yopilgan foydalanuvchi */
  | { signedOut: string };
type Listener = (change: Change) => void;

/**
 * Bajarilgan o'zgarishlar xabari: ochiq oynalar shundan yangilanadi. Tinglovchi bazada yangi holatni
 * ko'radi, chunki xabar tranzaksiya tugagach tarqaladi.
 */
@Injectable()
export class Changes {
  private readonly listeners = new Set<Listener>();

  constructor(@Inject(UnitOfWork) private readonly uow: UnitOfWork) {}

  publish(change: Change): void {
    this.uow.afterCommit(() => this.listeners.forEach((listen) => listen(change)));
  }

  subscribe(listener: Listener): void {
    this.listeners.add(listener);
  }
}
