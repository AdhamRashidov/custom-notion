import { JoinWorkspace } from '@/features/members/join-workspace';

type Props = { params: Promise<{ token: string }> };

export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  return <JoinWorkspace token={token} />;
}
