import 'server-only';
import { systemClock } from '@attendo/core';
import { ErrorNote } from '@attendo/ui/components/error-note';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { helpHref } from '../../../lib/copy';
import { LinkLabel } from '../../../lib/link-status';
import { reportError } from '../../../lib/sentry/report';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { onboardingCopy } from '../../onboarding';
import { loadAcademics, type AcademicsData } from '../queries';
import { AcademicsSettings } from './academics-settings';
import { academicsCopy } from './copy-server';

// /app/settings/academics (spec 8.12, ONB-F-006): what is saved, read as the student, and the
// section's words. The settings route puts it inside the section's page.

/** The section with its data and words; the Playwright harness hands it made-up data. */
export async function AcademicsView({ data }: { data: AcademicsData }) {
  const [copy, steps] = await Promise.all([academicsCopy(), onboardingCopy()]);
  return <AcademicsSettings data={data} copy={copy} steps={steps} />;
}

export async function AcademicsScreen() {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  // The proxy already checked; this only covers a session that ended in between.
  if (userId === undefined) redirect('/sign-in?next=%2Fapp%2Fsettings%2Facademics');

  let data: AcademicsData;
  try {
    data = await loadAcademics(supabase, userId, systemClock);
  } catch (error) {
    reportError(error, 'SYS-500');
    const steps = await onboardingCopy();
    return (
      <>
        <ErrorNote
          message={steps.errors['SYS-500']}
          code="SYS-500"
          report={{ href: helpHref('SYS-500'), label: steps.reportProblem }}
        />
        <Link href="/app/settings/academics" className="ui-button ui-button--secondary self-start">
          <LinkLabel>{steps.retry}</LinkLabel>
        </Link>
      </>
    );
  }
  return <AcademicsView data={data} />;
}
