import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { AuthScreen } from './auth-screen';
import { TEXT_LINK } from './copy';
import { fieldsCopy } from './copy-server';
import { ResendForm } from './resend-form';
import { single, type Param } from './screen-params';

// /verify-email (AUTH-F-003, AUTH-F-008), after a sign-up whose mail went out. `again`: the
// address had signed up before and was still waiting to be confirmed (ADR-0037). "Resend" can't
// tell a waiting address from a confirmed one or a mistyped one, so the footer has the way on for
// each, for everyone alike.

export async function VerifyEmailScreen({ again }: { again?: Param }) {
  const t = await getTranslations('auth.verifyEmail');
  const link = (href: '/sign-in' | '/sign-up') =>
    function FooterLink(chunks: ReactNode) {
      return (
        <Link href={href} className={TEXT_LINK}>
          {chunks}
        </Link>
      );
    };
  return (
    <AuthScreen
      title={t('title')}
      lead={t(single(again) === '1' ? 'leadAgain' : 'lead')}
      footer={
        <>
          <p>{t.rich('confirmed', { link: link('/sign-in') })}</p>
          <p>{t.rich('startOver', { link: link('/sign-up') })}</p>
        </>
      }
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
