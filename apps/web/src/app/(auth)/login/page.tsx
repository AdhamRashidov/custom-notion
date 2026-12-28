import { SignInFlow } from '@/features/auth/sign-in-flow';
import { safePath } from '@/lib/routes';

type Props = { searchParams: Promise<{ error?: string; next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error, next } = await searchParams;
  return <SignInFlow mode="login" next={safePath(next)} googleFailed={error === 'google'} />;
}
