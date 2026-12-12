import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK } from './copy';
import { fieldsCopy } from './copy-server';
import { ResendForm } from './resend-form';

// /verify-email (AUTH-F-003, AUTH-F-008): the same screen whether or not the address was new.

export async function VerifyEmailScreen() {
  const t = await getTranslations('auth.verifyEmail');
  return (
    <AuthScreen
      title={t('title')}
      lead={t.rich('lead', {
        link: (chunks) => (
          <Link href="/sign-in" className={TEXT_LINK}>
            {chunks}
          </Link>
        ),
      })}
    >
      <p className="text-small text-ink-2">{t('resendLead')}</p>
      <ResendForm
        copy={await fieldsCopy()}
        submitLabel={t('resend')}
        sentMessage={t('resent')}
        waitMessage={t('wait')}
      />
    </AuthScreen>
  );
}
