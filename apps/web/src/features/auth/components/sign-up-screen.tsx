import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK } from './copy';
import { consentCopy, fieldsCopy } from './copy-server';
import { turnstileSiteKey } from './screen-params';
import { SignUpForm } from './sign-up-form';

// /sign-up (AUTH-F-001, AUTH-F-002, PRV-P-002).

export async function SignUpScreen() {
  const t = await getTranslations('auth.signUp');
  return (
    <AuthScreen
      title={t('title')}
      lead={t('lead')}
      footer={
        <p>
          {t.rich('haveAccount', {
            link: (chunks) => (
              <Link href="/sign-in" className={TEXT_LINK}>
                {chunks}
              </Link>
            ),
          })}
        </p>
      }
    >
      <SignUpForm
        copy={await fieldsCopy()}
        consent={await consentCopy()}
        submitLabel={t('submit')}
        turnstileSiteKey={turnstileSiteKey()}
      />
    </AuthScreen>
  );
}
