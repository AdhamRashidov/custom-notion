'use client';

import type { PageDto, PageSection } from '@nova/shared';
import { Building2, ChevronDown, Eye, Globe, Lock, type LucideIcon, Users } from 'lucide-react';
import { useState } from 'react';
import { levelOf } from '@/features/sharing/levels';
import { useWorkspaceRole } from '@/features/workspaces/use-workspaces';
import { cn } from '@/lib/utils';
import { MovePageDialog } from './move-page-dialog';
import { useCanMove } from './use-can-move';

const PLACES: Record<PageSection, [label: string, icon: LucideIcon, hint: string]> = {
  workspace: ['Workspace', Building2, 'Workspace members can open this page'],
  shared: ['Shared', Users, 'Only invited people can open this page'],
  private: ['Private', Lock, 'Only you can open this page'],
};

const pill = 'flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 text-sm [&_svg]:size-3.5';

/** Sahifa nomi yonida: u kimlarga ochiq va shu odamning o'zi nima qila oladi. */
export function PageStatus({ page }: { page: PageDto }) {
  return (
    <>
      <PagePlace page={page} />
      {page.isPublic && (
        <span className={cn(pill, 'text-primary')} title="Anyone on the web with the link can view">
          <Globe aria-hidden /> <span className="max-sm:sr-only">Public</span>
        </span>
      )}
      <AccessLevelPill page={page} />
    </>
  );
}

/** Joyini almashtira oladigan odamga tugma, qolganlarga yozuv. Telefonda joy yo'q: Share va "•••" yetadi. */
function PagePlace({ page }: { page: PageDto }) {
  const canMove = useCanMove(page);
  const [moving, setMoving] = useState(false);
  const [label, Icon, hint] = PLACES[page.section];
  const content = (
    <>
      <Icon aria-hidden /> {label}
    </>
  );
  if (!canMove) {
    return (
      <span className={cn(pill, 'text-muted-foreground max-sm:hidden')} title={hint}>
        {content}
      </span>
    );
  }
  return (
    <>
      <button
        className={cn(pill, 'text-muted-foreground hover:bg-accent max-sm:hidden')}
        title={hint}
        aria-haspopup="dialog"
        onClick={() => setMoving(true)}
      >
        {content}
        <ChevronDown aria-hidden />
      </button>
      <MovePageDialog page={page} open={moving} onOpenChange={setMoving} />
    </>
  );
}

/** Odamning shu sahifadagi huquqi. O'z workspace'i va shaxsiy sahifasida to'liq huquq o'z-o'zidan ayon. */
export function AccessLevelPill({ page }: { page: PageDto }) {
  // To'liq huquqli odam doim kirgan bo'ladi: rolni faqat undan so'raymiz
  const hasFullAccess = page.access === 'full';
  const role = useWorkspaceRole(page.workspaceId, hasFullAccess);
  if (hasFullAccess && (!role || role === 'owner' || page.section === 'private')) return null;
  const { label, description } = levelOf(page.access);
  return (
    <span className={cn(pill, 'bg-muted text-muted-foreground')} title={description}>
      {page.access === 'view' && <Eye aria-hidden />} {label}
    </span>
  );
}
