import 'server-only';
import { getTranslations } from 'next-intl/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { AuthScreen } from './auth-screen';
import { consentCopy, fieldsCopy } from './copy-server';
import { googleName } from './screen-params';
import { WelcomeForm } from './welcome-form';

// /welcome (AUTH-F-002, PRV-P-002): "Before you start" for Google sign-ups.

export async function WelcomeScreen() {
  const t = await getTranslations('auth.welcome');
  // The proxy lets only a signed-in student without consent reach this page (4.3).
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  return (
    <AuthScreen title={t('title')} lead={t('lead')}>
      <WelcomeForm
        copy={await fieldsCopy()}
        consent={await consentCopy()}
        submitLabel={t('submit')}
        suggestedName={googleName(data.user?.user_metadata)}
      />
    </AuthScreen>
  );
}
