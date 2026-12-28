import { SignInFlow } from '@/features/auth/sign-in-flow';
import { safePath } from '@/lib/routes';

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return <SignInFlow mode="signup" next={safePath(next)} />;
}
