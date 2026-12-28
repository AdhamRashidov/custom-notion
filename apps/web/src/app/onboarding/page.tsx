import { OnboardingFlow } from '@/features/auth/onboarding-flow';
import { safePath } from '@/lib/routes';

type Props = { searchParams: Promise<{ next?: string }> };

export default async function OnboardingPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return <OnboardingFlow next={safePath(next)} />;
}
