import { SignInFlow } from '@/features/auth/sign-in-flow';

type Props = { searchParams: Promise<{ error?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error } = await searchParams;
  return <SignInFlow mode="login" googleFailed={error === 'google'} />;
}
