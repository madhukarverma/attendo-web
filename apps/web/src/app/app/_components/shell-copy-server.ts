import 'server-only';
import { getTranslations } from 'next-intl/server';
import { signOutCopy } from '../../../features/settings';
import { PRIMARY, SECONDARY, type ShellCopy } from './shell-copy';

export async function shellCopy(): Promise<ShellCopy> {
  const [t, common, errors, settings] = await Promise.all([
    getTranslations('shell'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  const reportProblem = settings('reportProblem');
  const nav = Object.fromEntries(
    [...PRIMARY, ...SECONDARY].map((destination) => [destination, t(`nav.${destination}`)]),
  ) as ShellCopy['nav'];
  return {
    messagesLabel: t('messages'),
    navLabel: t('nav.label'),
    nav,
    account: {
      label: t('account.label'),
      install: t('account.install'),
      signOut: settings('account.signOut.action'),
      signingOut: t('account.signingOut'),
    },
    signOut: await signOutCopy(),
    error: {
      title: t('error.title'),
      text: t('error.text'),
      retry: common('retry'),
      reportProblem,
      codes: { 'SYS-500': errors('SYS-500'), 'SYS-900': errors('SYS-900') },
    },
    release: {
      ready: t('release.ready'),
      reload: t('release.reload'),
      close: common('close'),
    },
    sync: {
      label: t('sync.label'),
      saved: t('sync.saved'),
      saving: t('sync.saving'),
      offline: t('sync.offline'),
      problem: t('sync.problem', { code: 'SYNC-204' }),
      problems: { 'SYNC-202': errors('SYNC-202'), 'SYNC-204': errors('SYNC-204') },
      signIn: t('sync.signIn'),
      retry: t('sync.retry'),
      reportProblem,
    },
  };
}
