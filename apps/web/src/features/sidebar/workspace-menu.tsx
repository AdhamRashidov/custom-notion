'use client';

import { Check, ChevronDown, LogOut, Monitor, Moon, Plus, Settings, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AccountDialog } from '@/features/auth/account-dialog';
import { useLogout, useMe } from '@/features/auth/use-auth';
import { CreateWorkspaceDialog } from '@/features/workspaces/create-workspace-dialog';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
import { workspaceHref } from '@/lib/routes';

const Initial = ({ name }: { name: string }) => (
  <span
    aria-hidden
    className="bg-muted-foreground/20 grid size-5 shrink-0 place-items-center rounded-sm text-xs font-medium"
  >
    {name.charAt(0).toUpperCase()}
  </span>
);

export function WorkspaceMenu({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { data: me } = useMe();
  const { data: workspaces = [] } = useWorkspaces();
  const logout = useLogout();
  const [creating, setCreating] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusTrigger = () => trigger.current?.focus();
  const current = workspaces.find((w) => w.id === workspaceId);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={trigger}
          className="hover:bg-accent text-foreground flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-sm font-semibold"
        >
          <Initial name={current?.name ?? ' '} />
          <span className="truncate">{current?.name}</span>
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel className="truncate">{me?.email}</DropdownMenuLabel>
          {workspaces.map((w) => (
            <DropdownMenuItem key={w.id} onSelect={() => router.push(workspaceHref(w.id))}>
              <Initial name={w.name} />
              <span className="flex-1 truncate">{w.name}</span>
              {w.id === workspaceId && <Check />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus /> New workspace
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="light">
              <Sun /> Light
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">
              <Moon /> Dark
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">
              <Monitor /> Use system setting
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
            <Settings /> My account
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => logout.mutate()}>
            <LogOut /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AccountDialog
        open={accountOpen}
        onOpenChange={setAccountOpen}
        onCloseAutoFocus={focusTrigger}
      />
      <CreateWorkspaceDialog
        open={creating}
        onOpenChange={setCreating}
        onCloseAutoFocus={focusTrigger}
      />
    </>
  );
}
