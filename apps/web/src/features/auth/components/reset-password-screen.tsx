import 'server-only';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { fieldsCopy } from './copy-server';
import { ResetPasswordForm } from './reset-password-form';
import { single, type Param } from './screen-params';

// /reset-password (AUTH-F-004), opened from the recovery link through /auth/callback, or from a
// confirm link (`confirmed`) when the address signed up more than once (AUTH-F-003).

export async function ResetPasswordScreen({ confirmed }: { confirmed?: Param }) {
  const t = await getTranslations('auth.resetPassword');
  const first = single(confirmed) === '1';
  return (
    <AuthScreen
      title={t(first ? 'confirmedTitle' : 'title')}
      lead={t(first ? 'confirmedLead' : 'lead')}
    >
      <ResetPasswordForm
        copy={await fieldsCopy()}
        submitLabel={t('submit')}
        newLinkLabel={t('newLink')}
      />
    </AuthScreen>
  );
}
