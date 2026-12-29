'use client';

import type { WorkspaceDto } from '@nova/shared';
import { type LucideIcon, Settings, SlidersHorizontal, UserRound, Users } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { AccountSettings } from '@/features/auth/account-settings';
import { MembersSettings } from '@/features/members/members-settings';
import { cn } from '@/lib/utils';
import { Preferences } from './preferences';
import { WorkspaceSettings } from './workspace-settings';

export type SettingsTab = 'account' | 'preferences' | 'general' | 'members';
type Tab = [tab: SettingsTab, label: string, icon: LucideIcon];

const GROUPS: [title: string, tabs: Tab[]][] = [
  [
    'Account',
    [
      ['account', 'My account', UserRound],
      ['preferences', 'Preferences', SlidersHorizontal],
    ],
  ],
  [
    'Workspace',
    [
      ['general', 'General', Settings],
      ['members', 'Members', Users],
    ],
  ],
];

type Props = {
  workspace: WorkspaceDto;
  /** Ochiq bo'lim; null = oyna yopiq */
  tab: SettingsTab | null;
  onTabChange: (tab: SettingsTab | null) => void;
} & Pick<ComponentProps<typeof DialogContent>, 'onCloseAutoFocus'>;

export function SettingsDialog({ workspace, tab, onTabChange, onCloseAutoFocus }: Props) {
  const label = GROUPS.flatMap(([, tabs]) => tabs).find(([id]) => id === tab)?.[1];
  // Mehmonga a'zolar ro'yxati yopiq
  const isAvailable = ([id]: Tab) => id !== 'members' || workspace.role !== 'guest';
  return (
    <Dialog open={tab !== null} onOpenChange={() => onTabChange(null)}>
      <DialogContent
        className="flex h-[min(680px,85svh)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl md:flex-row"
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <nav
          aria-label="Settings"
          className="bg-sidebar flex shrink-0 gap-1 overflow-x-auto p-2 max-md:mr-10 max-md:bg-transparent md:w-56 md:flex-col"
        >
          {GROUPS.map(([title, tabs]) => (
            <div key={title} className="flex gap-1 md:mb-3 md:flex-col md:gap-px">
              <h3 className="text-muted-foreground px-2 py-1 text-xs font-medium max-md:hidden">
                {title}
              </h3>
              {tabs.filter(isAvailable).map(([id, name, Icon]) => (
                <button
                  key={id}
                  type="button"
                  aria-current={id === tab ? 'page' : undefined}
                  className={cn(
                    'hover:bg-accent flex h-7 items-center gap-2 rounded-md px-2 text-sm whitespace-nowrap',
                    id === tab && 'bg-accent font-medium',
                  )}
                  onClick={() => onTabChange(id)}
                >
                  <Icon className="size-4 opacity-70 max-md:hidden" /> {name}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-6 md:px-10 md:py-9">
          <DialogTitle className="mb-1 text-lg font-semibold">{label}</DialogTitle>
          <DialogDescription className="mb-5 border-b pb-3">
            {tab === 'general' || tab === 'members'
              ? workspace.name
              : 'For you, in every workspace'}
          </DialogDescription>
          {tab === 'account' && <AccountSettings />}
          {tab === 'preferences' && <Preferences />}
          {tab === 'general' && <WorkspaceSettings workspace={workspace} />}
          {tab === 'members' && <MembersSettings workspace={workspace} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
