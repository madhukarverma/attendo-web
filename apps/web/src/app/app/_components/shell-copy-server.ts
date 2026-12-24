import 'server-only';
import { getTranslations } from 'next-intl/server';
import { PRIMARY, SECONDARY, type ShellCopy } from './shell-copy';

export async function shellCopy(): Promise<ShellCopy> {
  const [t, errors, settings] = await Promise.all([
    getTranslations('shell'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  const nav = Object.fromEntries(
    [...PRIMARY, ...SECONDARY].map((destination) => [destination, t(`nav.${destination}`)]),
  ) as ShellCopy['nav'];
  return {
    messagesLabel: t('messages'),
    navLabel: t('nav.label'),
    nav,
    sync: {
      label: t('sync.label'),
      saved: t('sync.saved'),
      saving: t('sync.saving'),
      offline: t('sync.offline'),
      problem: t('sync.problem', { code: 'SYNC-204' }),
      problems: { 'SYNC-202': errors('SYNC-202'), 'SYNC-204': errors('SYNC-204') },
      signIn: t('sync.signIn'),
      retry: t('sync.retry'),
      reportProblem: settings('reportProblem'),
    },
  };
}
