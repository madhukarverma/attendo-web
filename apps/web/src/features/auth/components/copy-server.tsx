import 'server-only';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import {
  TEXT_LINK,
  type ConsentCopy,
  type ErrorCopy,
  type FieldsCopy,
  type ShownCode,
} from './copy';

// Builds the auth forms' copy (copy.ts) from messages/en.json on the server.

const SHOWN = [
  'AUTH-101',
  'AUTH-102',
  'AUTH-103',
  'AUTH-104',
  'AUTH-105',
  'AUTH-106',
  'AUTH-107',
  'AUTH-108',
  'AUTH-109',
  'AUTH-110',
  'SYS-429',
  'SYS-500',
  'SYS-900',
] as const satisfies readonly ShownCode[];

export async function fieldsCopy(): Promise<FieldsCopy> {
  const t = await getTranslations('auth.common');
  const e = await getTranslations('errors');
  const errors = Object.fromEntries(
    // AUTH-109 keeps {date}: the form fills it in with the date the action returns.
    SHOWN.map((code) => [code, code === 'AUTH-109' ? String(e.raw(code)) : e(code)]),
  ) as ErrorCopy;
  const strength = (score: number) =>
    t('strength.label', { level: t('strength.level', { score: String(score) }) });
  return {
    email: t('email'),
    password: t('password'),
    newPassword: t('newPassword'),
    passwordHelper: t('passwordHelper'),
    passwordBreached: t('passwordBreached'),
    displayName: t('displayName'),
    displayNameHelper: t('displayNameHelper'),
    emailInvalid: t('emailInvalid'),
    displayNameInvalid: t('displayNameInvalid'),
    strength: [strength(0), strength(1), strength(2), strength(3), strength(4)],
    securityCheck: t('securityCheck'),
    google: t('google'),
    or: t('or'),
    reportProblem: t('reportProblem'),
    errors,
  };
}

export async function consentCopy(): Promise<ConsentCopy> {
  const t = await getTranslations('auth.common');
  // The links sit inside the sign-up form, so they open in a new tab: following one in the same
  // tab would lose what the student has typed, password included. The tab is announced.
  const newTab = t('newTab');
  const link = (href: '/terms' | '/privacy') =>
    function NewTabLink(chunks: ReactNode) {
      return (
        <Link href={href} className={TEXT_LINK} target="_blank" rel="noopener">
          {chunks}
          <span className="sr-only"> {newTab}</span>
        </Link>
      );
    };
  const privacy = link('/privacy');
  return {
    ageConfirmed: t('ageConfirmed'),
    terms: t.rich('terms', { terms: link('/terms'), privacy }),
    notice: t.rich('notice', { privacy }),
  };
}
