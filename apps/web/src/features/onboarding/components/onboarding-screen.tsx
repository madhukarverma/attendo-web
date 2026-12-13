import 'server-only';
import { systemClock } from '@attendo/core';
import { redirect } from 'next/navigation';
import { reportError } from '../../../lib/sentry/report';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { loadOnboarding, type OnboardingData } from '../queries';
import { onboardingCopy } from './copy-server';
import { OnboardingFlow } from './onboarding-flow';
import { StepError } from './step-error';

// /onboarding (spec 8.2): the proxy lets only a signed-in student who has consented and isn't
// onboarded yet reach it (4.3). The page reads what is saved and shows the step it gives.

export async function OnboardingScreen() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  // The proxy already checked; this only covers a session that ended in between.
  if (userId === undefined) redirect('/sign-in?next=%2Fonboarding');
  const copy = await onboardingCopy();

  let data: OnboardingData;
  try {
    data = await loadOnboarding(supabase, userId, systemClock);
  } catch (error) {
    reportError(error, 'SYS-500');
    return (
      <main id="main" className="mx-auto flex max-w-[35rem] flex-col gap-6 px-4 py-12">
        <h1 className="font-display text-h1">{copy.title}</h1>
        <StepError copy={copy} code="SYS-500" />
        <a href="/onboarding" className="ui-button ui-button--secondary">
          {copy.retry}
        </a>
      </main>
    );
  }
  return <OnboardingFlow data={data} copy={copy} />;
}
