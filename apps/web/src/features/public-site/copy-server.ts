import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { ErrorCopy } from './components/error-copy';

/** The public error view's words, resolved on the server (see error-copy.tsx). */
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
    code: errors('SYS-500'),
  };
}
