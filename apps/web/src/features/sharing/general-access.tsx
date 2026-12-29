'use client';

import type { AccessLevel, GeneralAccessInput, PageDto, ShareDto } from '@nova/shared';
import { Building2, Check, ChevronDown, Globe, Lock, type LucideIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AccessMenu } from './access-menu';
import { levelLabel } from './levels';
import { useGeneralAccess } from './use-sharing';

type Audience = 'invited' | 'workspace' | 'web';

const audienceOf = ({ web, workspace }: ShareDto): Audience => {
  if (web.enabled) return 'web';
  return workspace.access === 'none' ? 'invited' : 'workspace';
};

/** Tanlovga mos so'rov. Web'ga ochish workspace huquqini o'zgartirmaydi. */
function settingsFor(audience: Audience, { workspace }: ShareDto): GeneralAccessInput {
  if (audience === 'web') return { web: true };
  if (audience === 'invited') return { workspace: 'none', web: false };
  return { web: false, ...(workspace.access === 'none' && { workspace: 'full' }) };
}

type Props = { page: PageDto; share: ShareDto; workspaceName: string; canManage: boolean };

export function GeneralAccess({ page, share, workspaceName, canManage }: Props) {
  const configure = useGeneralAccess(page);
  const { workspace, web } = share;
  const audience = audienceOf(share);
  const options: Record<Audience, [label: string, icon: LucideIcon]> = {
    invited: ['Only people invited', Lock],
    workspace: [`Everyone at ${workspaceName}`, Building2],
    web: ['Anyone on the web with link', Globe],
  };
  // Yuqoridagi sahifa web'ga ochiq bo'lsa, buni faqat butunlay yopib uzish mumkin
  const available = (Object.entries(options) as [Audience, [string, LucideIcon]][]).filter(
    ([id]) => id !== 'workspace' || !web.source,
  );
  const [label, Icon] = options[audience];
  const disabled = !canManage || configure.isPending;

  const workspaceLevel = workspace.access !== 'none' && (
    <LevelOf
      page={page}
      label={`Everyone at ${workspaceName}`}
      level={workspace.access}
      canManage={canManage}
      disabled={disabled}
      onChange={(level) => configure.mutate({ workspace: level })}
    />
  );

  return (
    <section className="grid gap-1">
      <h3 className="text-muted-foreground px-1 text-xs font-medium">General access</h3>
      <div className="flex min-h-9 items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`General access: ${label}`}
            disabled={disabled}
            className="enabled:hover:bg-accent flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-1 text-left text-sm"
          >
            <Icon className="size-5 shrink-0 opacity-60" />
            <span className="truncate">{label}</span>
            {canManage && <ChevronDown className="size-3.5 shrink-0 opacity-60" />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-72">
            {available.map(([id, [name, OptionIcon]]) => (
              <DropdownMenuItem
                key={id}
                onSelect={() => {
                  if (id !== audience) configure.mutate(settingsFor(id, share));
                }}
              >
                <OptionIcon /> <span className="flex-1 truncate">{name}</span>
                {id === audience && <Check aria-label="Current access" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {audience === 'web' && (
          <span className="text-muted-foreground px-1.5 text-sm">{levelLabel('view')}</span>
        )}
        {audience === 'workspace' && workspaceLevel}
      </div>
      {audience === 'web' && workspaceLevel && (
        <div className="flex min-h-9 items-center gap-2 px-1 text-sm">
          <Building2 className="size-5 shrink-0 opacity-60" />
          <span className="min-w-0 flex-1 truncate">{options.workspace[0]}</span>
          {workspaceLevel}
        </div>
      )}
      {web.source && (
        <p className="text-muted-foreground px-1 text-xs">
          Open to the web because {web.source.title || 'a page above'} is.
        </p>
      )}
      {share.isOverridden && canManage && (
        <p className="text-muted-foreground px-1 text-xs">
          Access differs from the page above.{' '}
          <button
            type="button"
            className="text-primary hover:underline"
            disabled={configure.isPending}
            onClick={() => configure.mutate({ workspace: null })}
          >
            Restore
          </button>
        </p>
      )}
    </section>
  );
}

type LevelOfProps = {
  page: PageDto;
  label: string;
  level: AccessLevel;
  canManage: boolean;
  disabled: boolean;
  onChange: (level: AccessLevel) => void;
};

function LevelOf({ canManage, ...props }: LevelOfProps) {
  if (canManage) return <AccessMenu {...props} />;
  return (
    <span className="text-muted-foreground shrink-0 px-1.5 text-sm">{levelLabel(props.level)}</span>
  );
}
