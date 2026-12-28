import { ResetPasswordForm } from '@/features/auth/reset-password-form';
import { safePath } from '@/lib/routes';

type Props = { searchParams: Promise<{ next?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return <ResetPasswordForm next={safePath(next)} />;
}
