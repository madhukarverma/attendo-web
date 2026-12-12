import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK } from './copy';
import { fieldsCopy } from './copy-server';
import { ForgotPasswordForm } from './forgot-password-form';
import { turnstileSiteKey } from './screen-params';

// /forgot-password (AUTH-F-004).

function backToSignIn(t: Awaited<ReturnType<typeof getTranslations<'auth.forgotPassword'>>>) {
  return (
    <p>
      {t.rich('back', {
        link: (chunks) => (
          <Link href="/sign-in" className={TEXT_LINK}>
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}

export async function ForgotPasswordScreen() {
  const t = await getTranslations('auth.forgotPassword');
  return (
    <AuthScreen title={t('title')} lead={t('lead')} footer={backToSignIn(t)}>
      <ForgotPasswordForm
        copy={await fieldsCopy()}
        submitLabel={t('submit')}
        sentMessage={t('sent')}
        turnstileSiteKey={turnstileSiteKey()}
      />
    </AuthScreen>
  );
}
