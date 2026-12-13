import 'server-only';
import { getTranslations } from 'next-intl/server';
import { LoadingView } from './loading-view';

/** /onboarding's loading.tsx: the delayed skeleton with its copy. */
export async function OnboardingLoading() {
  const t = await getTranslations('common');
  return <LoadingView label={t('loading')} slowNote={t('stillLoading')} />;
}
