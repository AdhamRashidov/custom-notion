'use client';

import type { AccountDto, WorkspaceDto } from '@nova/shared';
import { Check, ChevronDown, LogOut, Mail, Plus, Settings, UserRoundPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { GuestBadge } from '@/components/guest-badge';
import { Initial } from '@/components/initial';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAccounts, useLogout, useMe, useSwitchAccount } from '@/features/auth/use-auth';
import { countMembers } from '@/features/members/count-members';
import { roleLabel } from '@/features/members/roles';
import { SettingsDialog, type SettingsTab } from '@/features/settings/settings-dialog';
import { CreateWorkspaceDialog } from '@/features/workspaces/create-workspace-dialog';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
import { ADD_ACCOUNT_HREF, workspaceHref } from '@/lib/routes';

/** Notion'dagi tartib: joriy workspace va uning amallari, keyin hisoblar workspace'lari bilan. */
export function WorkspaceMenu({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [creating, setCreating] = useState(false);
  const { data: me } = useMe();
  const { data: workspaces = [] } = useWorkspaces();
  const { data: accounts = [] } = useAccounts(open);
  const switchAccount = useSwitchAccount();
  const logout = useLogout();
  const trigger = useRef<HTMLButtonElement>(null);
  const focusTrigger = () => trigger.current?.focus();
  const current = workspaces.find((w) => w.id === workspaceId);
  const otherAccounts = accounts.filter((account) => !account.isCurrent);

  /** Hisob to'liq qayta yuklash bilan almashadi: xotirada oldingisining ma'lumoti qolmaydi. */
  const openInAccount = (accountId: string, path: string) =>
    switchAccount.mutate({ accountId, path });

  return (
    <>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger
          ref={trigger}
          className="hover:bg-accent flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm font-medium"
        >
          <Initial name={current?.name ?? ' '} />
          <span className="truncate">{current?.name}</span>
          {current?.role === 'guest' && <GuestBadge />}
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[300px]">
          {current && (
            <div className="flex items-center gap-2.5 px-2 pt-1.5 pb-2.5">
              <Initial name={current.name} className="size-9 rounded-md text-lg" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{current.name}</span>
                <span className="text-muted-foreground block text-xs">
                  {roleLabel(current.role)}
                  {current.role !== 'guest' && ` · ${countMembers(current.memberCount)}`}
                </span>
              </span>
            </div>
          )}
          <DropdownMenuSeparator />
          {current && (
            <DropdownMenuItem onSelect={() => setSettingsTab('account')}>
              <Settings /> Settings
            </DropdownMenuItem>
          )}
          {current?.role === 'owner' && (
            <DropdownMenuItem onSelect={() => setSettingsTab('members')}>
              <Mail /> Invite members
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => router.push(ADD_ACCOUNT_HREF)}>
            <UserRoundPlus /> Add account
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="truncate">{me?.email}</DropdownMenuLabel>
          {workspaces.map((w) => (
            <WorkspaceItem
              key={w.id}
              workspace={w}
              isCurrent={w.id === workspaceId}
              onSelect={() => router.push(workspaceHref(w.id))}
            />
          ))}
          <DropdownMenuItem className="text-primary" onSelect={() => setCreating(true)}>
            <Plus className="text-primary" /> New workspace
          </DropdownMenuItem>
          {otherAccounts.map((account) => (
            <OtherAccount key={account.id} account={account} onOpen={openInAccount} />
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => logout.mutate('current')}>
            <LogOut /> Log out
          </DropdownMenuItem>
          {otherAccounts.length > 0 && (
            <DropdownMenuItem onSelect={() => logout.mutate('all')}>
              <LogOut /> Log out all
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {current && (
        <SettingsDialog
          workspace={current}
          tab={settingsTab}
          onTabChange={setSettingsTab}
          onCloseAutoFocus={focusTrigger}
        />
      )}
      <CreateWorkspaceDialog
        open={creating}
        onOpenChange={setCreating}
        onCloseAutoFocus={focusTrigger}
      />
    </>
  );
}

type WorkspaceItemProps = { workspace: WorkspaceDto; isCurrent?: boolean; onSelect: () => void };

function WorkspaceItem({ workspace: { name, role }, isCurrent, onSelect }: WorkspaceItemProps) {
  return (
    <DropdownMenuItem onSelect={onSelect}>
      <Initial name={name} />
      <span className="truncate">{name}</span>
      {role === 'guest' && <GuestBadge />}
      {isCurrent && <Check aria-label="Current workspace" className="ml-auto" />}
    </DropdownMenuItem>
  );
}

type OtherAccountProps = {
  account: AccountDto;
  onOpen: (accountId: string, path: string) => void;
};

function OtherAccount({ account: { id, email, workspaces }, onOpen }: OtherAccountProps) {
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel>
      {workspaces.map((w) => (
        <WorkspaceItem key={w.id} workspace={w} onSelect={() => onOpen(id, workspaceHref(w.id))} />
      ))}
      {workspaces.length === 0 && (
        <DropdownMenuItem onSelect={() => onOpen(id, '/')}>Finish setting up</DropdownMenuItem>
      )}
    </>
  );
}
