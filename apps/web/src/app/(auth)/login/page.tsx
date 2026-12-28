import { SignInFlow } from '@/features/auth/sign-in-flow';
import { safePath } from '@/lib/routes';

type Props = { searchParams: Promise<{ error?: string; next?: string; add?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error, next, add } = await searchParams;
  return (
    <SignInFlow
      mode="login"
      next={safePath(next)}
      adding={add !== undefined}
      googleFailed={error === 'google'}
    />
  );
}
