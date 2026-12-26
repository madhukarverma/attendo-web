import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK, TOUCH_LINK } from './copy';
import { consentCopy, fieldsCopy } from './copy-server';
import { turnstileSiteKey } from './screen-params';
import { SignUpForm } from './sign-up-form';

// /sign-up (AUTH-F-001, AUTH-F-002, PRV-P-002). Supabase doesn't say how an existing account was
// made, so AUTH-110 names both ways in and a third, a password set by email, that opens either.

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
        waysIn={
          <>
            <p className="w-full text-small">{t('exists.how')}</p>
            <Link href="/sign-in" className={TOUCH_LINK}>
              {t('exists.signIn')}
            </Link>
            <Link href="/forgot-password" className={TOUCH_LINK}>
              {t('exists.setPassword')}
            </Link>
          </>
        }
      />
    </AuthScreen>
  );
}
