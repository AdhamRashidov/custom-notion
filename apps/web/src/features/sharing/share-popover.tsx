'use client';

import { type AccessLevel, type PageDto, sharePageSchema } from '@nova/shared';
import { Link2, Lock, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmailsForm } from '@/components/emails-form';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { can } from '@/features/pages/page-permissions';
import { useWorkspaces } from '@/features/workspaces/use-workspaces';
import { copyLink } from '@/lib/copy-link';
import { pageHref } from '@/lib/routes';
import { AccessMenu } from './access-menu';
import { GeneralAccess } from './general-access';
import { PeopleList } from './people-list';
import { useInviteToPage, useShare } from './use-sharing';

const SECTION_ICONS = { private: Lock, shared: Users, workspace: null } as const;

export function SharePopover({ page }: { page: PageDto }) {
  const Icon = SECTION_ICONS[page.section];
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost">{Icon && <Icon aria-hidden />} Share</Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={8}
        aria-label="Share"
        className="w-[430px] max-w-[calc(100vw-1rem)] gap-3 p-3"
      >
        <SharePanel page={page} />
      </PopoverContent>
    </Popover>
  );
}

function SharePanel({ page }: { page: PageDto }) {
  const { data: share, error, refetch } = useShare(page);
  const { data: workspaces } = useWorkspaces();
  const workspaceName = workspaces?.find((w) => w.id === page.workspaceId)?.name ?? 'workspace';
  const canManage = can(page, 'full');
  if (!share && error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!share) return <Skeleton aria-busy className="h-24 w-full" />;
  return (
    <>
      {canManage && <InviteToPage page={page} />}
      {share.people.length > 0 && (
        <PeopleList page={page} people={share.people} canManage={canManage} />
      )}
      <GeneralAccess
        page={page}
        share={share}
        workspaceName={workspaceName}
        canManage={canManage}
      />
      <Button
        variant="outline"
        className="justify-self-end self-end"
        onClick={() => void copyLink(pageHref(page))}
      >
        <Link2 /> Copy link
      </Button>
    </>
  );
}

function InviteToPage({ page }: { page: PageDto }) {
  const invite = useInviteToPage(page);
  const [level, setLevel] = useState<AccessLevel>('full');
  return (
    <EmailsForm
      schema={sharePageSchema}
      toInput={(emails) => ({ emails, level })}
      pending={invite.isPending}
      error={invite.error?.message}
      onSubmit={(input, clear) =>
        invite.mutate(input, {
          onSuccess: ({ emailed }) => {
            clear();
            if (emailed) toast('Invited');
            else toast.warning('Shared, but the email couldn’t be sent. Copy the link instead');
          },
        })
      }
    >
      <AccessMenu label="Access to give" page={page} level={level} onChange={setLevel} />
    </EmailsForm>
  );
}
