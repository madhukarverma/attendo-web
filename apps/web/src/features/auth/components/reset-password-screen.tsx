import 'server-only';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { fieldsCopy } from './copy-server';
import { ResetPasswordForm } from './reset-password-form';

// /reset-password (AUTH-F-004), opened from the recovery link through /auth/callback.

export async function ResetPasswordScreen() {
  const t = await getTranslations('auth.resetPassword');
  return (
    <AuthScreen title={t('title')} lead={t('lead')}>
      <ResetPasswordForm
        copy={await fieldsCopy()}
        submitLabel={t('submit')}
        newLinkLabel={t('newLink')}
      />
    </AuthScreen>
  );
}
