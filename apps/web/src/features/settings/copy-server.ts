import 'server-only';
import { getTranslations } from 'next-intl/server';
import { deviceCopy } from '../../lib/device-copy-server';
import type {
  AccountCopy,
  AppearanceCopy,
  SettingsCode,
  SettingsErrorCopy,
  SignOutCopy,
} from './copy';

const CODES: readonly SettingsCode[] = ['SYS-500', 'SYS-900', 'SYNC-205'];

async function errorCopy(): Promise<SettingsErrorCopy> {
  const t = await getTranslations('settings');
  const errors = await getTranslations('errors');
  return {
    errors: Object.fromEntries(CODES.map((code) => [code, errors(code)])) as Record<
      SettingsCode,
      string
    >,
    reportProblem: t('reportProblem'),
  };
}

export async function appearanceCopy(): Promise<AppearanceCopy> {
  const t = await getTranslations('settings.appearance');
  return {
    ...(await deviceCopy()),
    theme: {
      label: t('theme.label'),
      light: t('theme.light'),
      dark: t('theme.dark'),
      system: t('theme.system'),
      hint: t('theme.hint'),
    },
    motion: {
      label: t('motion.label'),
      apple: t('motion.apple'),
      none: t('motion.none'),
      hint: t('motion.hint'),
      reduced: t('motion.reduced'),
    },
  };
}

export async function signOutCopy(): Promise<SignOutCopy> {
  const t = await getTranslations('settings.account');
  return {
    ...(await errorCopy()),
    confirm: {
      question: t('confirm.question'),
      lostOne: t('confirm.lostOne'),
      // The count is filled in on the device: keep the slot.
      lostMany: String(t.raw('confirm.lostMany')),
      go: t('confirm.go'),
      cancel: t('confirm.cancel'),
    },
    offline: t('offline'),
  };
}

export async function accountCopy(): Promise<AccountCopy> {
  const t = await getTranslations('settings.account');
  return {
    ...(await signOutCopy()),
    signOut: {
      title: t('signOut.title'),
      text: t('signOut.text'),
      action: t('signOut.action'),
    },
    everywhere: {
      title: t('everywhere.title'),
      text: t('everywhere.text'),
      action: t('everywhere.action'),
    },
  };
}
