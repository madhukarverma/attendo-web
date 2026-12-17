import 'server-only';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ERROR_CODES, isErrorCode, type ErrorCode } from '../../../lib/errors';
import { pageMetadata } from '../metadata';

// `/help/errors/<CODE>` (spec 17): one page per code in use, built at build time from en.json's
// errors (any other address is a 404). Each shows its code and message and has its own title,
// description and canonical, with the help page's share image (PUB-N-003); what happened and what
// to do arrive with TG16's error-code pages.

/** The codes to build a page for. */
export function helpErrorParams(): { code: ErrorCode }[] {
  return ERROR_CODES.map((code) => ({ code }));
}

function knownCode(code: string): ErrorCode {
  if (!isErrorCode(code)) notFound();
  return code;
}

export async function helpErrorMetadata(code: string): Promise<Metadata> {
  const known = knownCode(code);
  const t = await getTranslations('publicSite.helpError');
  return pageMetadata({
    title: t('title', { code: known }),
    description: t('description', { code: known }),
    path: `/help/errors/${known}`,
    image: 'help',
  });
}

export async function HelpErrorPage({ code }: { code: string }) {
  const known = knownCode(code);
  const [t, help, errors] = await Promise.all([
    getTranslations('publicSite.helpError'),
    getTranslations('publicSite.help'),
    getTranslations('errors'),
  ]);
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <h1 className="font-display text-h1">{t('title', { code: known })}</h1>
      <p className="mt-4 max-w-[60ch] text-body-strong">
        {errors(known, { date: help('errors.date') })}
      </p>
      <p className="mt-3 max-w-[60ch] text-ink-2">{t('more')}</p>
      <p className="mt-8">
        <Link href="/help" className="font-semibold underline underline-offset-4">
          {t('back')}
        </Link>
      </p>
    </main>
  );
}
