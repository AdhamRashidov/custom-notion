import type { MemberRole } from '@nova/shared';
import { cn } from '@/lib/utils';
import { roleLabel } from './roles';

/** Begona workspace'dagi rol. Egasida belgi yo'q: u o'z joyida. */
export function RoleBadge({ role }: { role: MemberRole }) {
  if (role === 'owner') return null;
  return (
    <span
      className={cn(
        'shrink-0 rounded-sm px-1.5 text-xs/5 font-medium',
        role === 'guest' ? 'bg-guest text-guest-foreground' : 'bg-muted text-muted-foreground',
      )}
    >
      {roleLabel(role)}
    </span>
  );
}
