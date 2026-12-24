import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { ClassesCopy } from './copy';

export async function classesCopy(): Promise<ClassesCopy> {
  const [t, common, errors, settings] = await Promise.all([
    getTranslations('attendance'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  const target = { target: '{target}' };
  const count = { count: '{count}' };
  return {
    title: t('classes.title'),
    weekend: t('classes.weekend'),
    blocked: {
      beforeTerm: t('classes.blocked.beforeTerm'),
      future: t('classes.blocked.future'),
    },
    noSubjects: {
      title: t('classes.noSubjects.title'),
      text: t('classes.noSubjects.text'),
      action: t('classes.noSubjects.action'),
    },
    statuses: {
      present: t('statuses.present'),
      absent: t('statuses.absent'),
      cancelled: t('statuses.cancelled'),
    },
    marksOf: t('classes.marksOf', { name: '{name}', day: '{day}' }),
    double: t('classes.double'),
    doubleOf: t('classes.doubleOf', { name: '{name}' }),
    tones: {
      onTrack: t('tones.onTrack'),
      close: t('tones.close', target),
      below: t('tones.below', target),
    },
    lines: {
      canMiss: t('lines.canMiss', count),
      canMissAny: t('lines.canMissAny'),
      dontMissNext: t('lines.dontMissNext'),
      attendNext: t('lines.attendNext', count),
      unreachable: t('lines.unreachable'),
    },
    loading: common('loading'),
    stillLoading: common('stillLoading'),
    errors: {
      'ATT-301': errors('ATT-301'),
      'ATT-302': errors('ATT-302'),
      'SYS-900': errors('SYS-900'),
    },
    retry: common('retry'),
    reportProblem: settings('reportProblem'),
  };
}
