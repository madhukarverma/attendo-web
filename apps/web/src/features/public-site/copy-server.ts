import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { ErrorCopy } from '../../lib/error-copy';

/** The error screen's words on the public pages, resolved on the server (lib/error-copy.tsx). */
export async function errorCopy(): Promise<ErrorCopy> {
  const [t, common, errors] = await Promise.all([
    getTranslations('publicSite.error'),
    getTranslations('common'),
    getTranslations('errors'),
  ]);
  return {
    title: t('title'),
    text: t('text'),
    retry: common('retry'),
    home: t('home'),
    reportProblem: t('reportProblem'),
    codes: { 'SYS-500': errors('SYS-500'), 'SYS-900': errors('SYS-900') },
  };
}
