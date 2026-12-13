import 'server-only';
import { getTranslations } from 'next-intl/server';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { accountCopy } from '../copy-server';
import { AccountActions } from './account-actions';
import { SectionScreen } from './section-screen';

/** /app/settings/account (AUTH-F-006): who is signed in, and the two ways to sign out. */
export async function AccountScreen() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = data?.claims.email;
  const t = await getTranslations('settings.account');
  return (
    <SectionScreen section="account">
      {typeof email === 'string' && email !== '' && (
        <p className="text-ink-2">{t('signedInAs', { email })}</p>
      )}
      <AccountActions copy={await accountCopy()} />
    </SectionScreen>
  );
}
