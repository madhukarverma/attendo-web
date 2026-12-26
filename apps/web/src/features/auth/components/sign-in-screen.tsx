import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK } from './copy';
import { fieldsCopy } from './copy-server';
import { callbackError, single, type Param } from './screen-params';
import { SignInForm } from './sign-in-form';
import { safeNextPath } from '../../../lib/security/safe-next';

// /sign-in (AUTH-F-001, AUTH-F-008): the email form, Google, and the links to reset and sign up.

export async function SignInScreen({ next, error }: { next?: Param; error?: Param }) {
  const t = await getTranslations('auth.signIn');
  return (
    <AuthScreen
      title={t('title')}
      lead={t('lead')}
      footer={
        <>
          <p>
            <Link href="/forgot-password" className={TEXT_LINK}>
              {t('forgot')}
            </Link>
          </p>
          <p>
            {t.rich('noAccount', {
              link: (chunks) => (
                <Link href="/sign-up" className={TEXT_LINK}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </>
      }
    >
      <SignInForm
        copy={await fieldsCopy()}
        submitLabel={t('submit')}
        googleHint={t('googleHint')}
        next={safeNextPath(single(next)) ?? undefined}
        initialError={callbackError(error)}
      />
    </AuthScreen>
  );
}
