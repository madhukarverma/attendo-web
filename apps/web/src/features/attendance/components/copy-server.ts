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
  const name = { name: '{name}' };
  const day = { day: '{day}' };
  const target = { target: '{target}' };
  const count = { count: '{count}' };
  const numbers = { ...name, percent: '{percent}', line: '{line}' };
  return {
    title: t('classes.title'),
    weekend: t('classes.weekend'),
    blocked: {
      beforeTerm: t('classes.blocked.beforeTerm'),
      future: t('classes.blocked.future'),
    },
    days: t('classes.days'),
    dayToday: t('classes.dayToday', day),
    dayMarked: t('classes.dayMarked', day),
    backToToday: t('classes.backToToday', day),
    chooseDate: t('classes.chooseDate'),
    noSubjects: {
      title: t('classes.noSubjects.title'),
      text: t('classes.noSubjects.text'),
      action: t('classes.noSubjects.action'),
    },
    views: {
      label: t('classes.views.label'),
      list: t('classes.views.list'),
      swipe: t('classes.views.swipe'),
    },
    statuses: {
      present: t('statuses.present'),
      absent: t('statuses.absent'),
      cancelled: t('statuses.cancelled'),
    },
    marksOf: t('classes.marksOf', { ...name, ...day }),
    double: t('classes.double'),
    doubleOf: t('classes.doubleOf', name),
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
    numbersOf: t('classes.numbersOf', numbers),
    undone: t('classes.undone', numbers),
    marked: {
      present: t('marked.present', name),
      absent: t('marked.absent', name),
      cancelled: t('marked.cancelled', name),
      twice: t('marked.twice', { marked: '{marked}' }),
      cleared: t('marked.cleared', name),
      undo: t('marked.undo'),
    },
    swipe: {
      stamps: {
        right: t('classes.swipe.stamps.right'),
        left: t('classes.swipe.stamps.left'),
        down: t('classes.swipe.stamps.down'),
        up: t('classes.swipe.stamps.up'),
      },
      presentTwice: t('classes.swipe.presentTwice'),
      next: t('classes.swipe.next', name),
      allMarked: {
        title: t('classes.swipe.allMarked.title'),
        text: t('classes.swipe.allMarked.text', day),
      },
    },
    loading: common('loading'),
    stillLoading: common('stillLoading'),
    errors: {
      'ATT-301': errors('ATT-301'),
      'ATT-302': errors('ATT-302'),
      'SYS-900': errors('SYS-900'),
    },
    about: t('classes.about', { ...name, message: '{message}' }),
    retry: common('retry'),
    reportProblem: settings('reportProblem'),
  };
}
