import type { MemberDto, MemberRole } from '@nova/shared';
import type { RateLimit } from '../../../shared/domain/rate-limit.js';
import { NotFoundError, RuleViolationError } from '../../../shared/domain/domain-error.js';

/** Workspace egasiz qolmaydi: rolni almashtirish ham, chiqish ham shu yerda tekshiriladi. */
export function assertCanLoseOwner(members: MemberDto[], userId: string): void {
  const member = members.find((m) => m.id === userId);
  if (!member) throw new NotFoundError('Member not found');
  const isOwner = (role: MemberRole) => role === 'owner';
  if (isOwner(member.role) && members.filter((m) => isOwner(m.role)).length === 1) {
    throw new RuleViolationError(
      'A workspace needs at least one owner. Make someone else an owner first',
    );
  }
}

/** Ketayotgan odamning ishi qaysi egasiga o'tadi. Avval `assertCanLoseOwner` tekshirilgan bo'ladi. */
export function handover(members: MemberDto[], leavingId: string): { email: string; heir: string } {
  const leaving = members.find((m) => m.id === leavingId)!;
  const heir = members.find((m) => m.role === 'owner' && m.id !== leavingId)!;
  return { email: leaving.email.toLowerCase(), heir: heir.email.toLowerCase() };
}

/** Havoladagi belgi; bazaga faqat shu ko'rinishdagisi yuboriladi. */
export const isInviteToken = (token: string) => /^[\w-]{32}$/.test(token);

export const inviteLimit = (userId: string): RateLimit => ({
  message: 'Too many invites. Try again in an hour',
  quotas: [{ key: `invite:${userId}`, limit: 100, windowMs: 60 * 60_000 }],
});
