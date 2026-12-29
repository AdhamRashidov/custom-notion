'use client';

import type { PageDto, SharedPersonDto } from '@nova/shared';
import { Initial } from '@/components/initial';
import { useMe } from '@/features/auth/use-auth';
import { RoleBadge } from '@/features/members/role-badge';
import { AccessMenu } from './access-menu';
import { levelLabel } from './levels';
import { usePersonAccess } from './use-sharing';

type Props = { page: PageDto; people: SharedPersonDto[]; canManage: boolean };

export function PeopleList({ page, people, canManage }: Props) {
  const { data: me } = useMe();
  const change = usePersonAccess(page);
  const isMe = (email: string) => email === me?.email.toLowerCase();
  const sorted = people.toSorted((a, b) => Number(isMe(b.email)) - Number(isMe(a.email)));
  return (
    <ul aria-label="People with access" className="max-h-64 overflow-y-auto">
      {sorted.map(({ email, name, role, level, source }) => {
        const note = role === 'pending' && 'Hasn’t joined yet';
        const origin = source && `Access from ${source.title || 'a page above'}`;
        const details = [name && email, note, origin].filter(Boolean).join(' · ');
        return (
          <li key={email} className="flex min-h-11 items-center gap-2.5 px-1">
            <Initial name={name || email} className="size-7 rounded-full" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="flex items-center gap-1.5">
                <span className="truncate">{name || email}</span>
                {isMe(email) && <span className="text-muted-foreground">(you)</span>}
                {role !== 'pending' && <RoleBadge role={role} />}
              </span>
              <span className="text-muted-foreground block truncate text-xs">{details}</span>
            </span>
            {canManage ? (
              <AccessMenu
                label={`Access of ${name || email}`}
                page={page}
                level={level}
                disabled={change.isPending}
                onChange={(next) => change.mutate({ email, level: next })}
                // Yuqoridan kelgan huquq shu yerda olib tashlanmaydi
                onRemove={source ? undefined : () => change.mutate({ email, level: null })}
              />
            ) : (
              <span className="text-muted-foreground shrink-0 px-1.5 text-sm">
                {levelLabel(level)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
