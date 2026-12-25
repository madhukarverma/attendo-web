import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { ClassesCopy, MarkingCopy, SubjectCopy } from './copy';

const DAY = { day: '{day}' };
const NAME = { name: '{name}' };

async function markingCopy(): Promise<MarkingCopy> {
  const [t, common, errors, settings] = await Promise.all([
    getTranslations('attendance'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  const target = { target: '{target}' };
  const count = { count: '{count}' };
  const numbers = { ...NAME, percent: '{percent}', line: '{line}' };
  return {
    statuses: {
      present: t('statuses.present'),
      absent: t('statuses.absent'),
      cancelled: t('statuses.cancelled'),
    },
    marksOf: t('marksOf', { ...NAME, ...DAY }),
    double: t('double'),
    doubleOf: t('doubleOf', NAME),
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
    numbersOf: t('numbersOf', numbers),
    undone: t('undone', numbers),
    marked: {
      present: t('marked.present', NAME),
      absent: t('marked.absent', NAME),
      cancelled: t('marked.cancelled', NAME),
      twice: t('marked.twice', { marked: '{marked}' }),
      cleared: t('marked.cleared', NAME),
      undo: t('marked.undo'),
    },
    loading: common('loading'),
    stillLoading: common('stillLoading'),
    errors: {
      'ATT-301': errors('ATT-301'),
      'ATT-302': errors('ATT-302'),
      'SYS-900': errors('SYS-900'),
    },
    about: t('about', { ...NAME, message: '{message}' }),
    retry: common('retry'),
    reportProblem: settings('reportProblem'),
  };
}

export async function classesCopy(): Promise<ClassesCopy> {
  const [t, marking] = await Promise.all([getTranslations('attendance.classes'), markingCopy()]);
  return {
    ...marking,
    title: t('title'),
    weekend: t('weekend'),
    blocked: {
      beforeTerm: t('blocked.beforeTerm'),
      future: t('blocked.future'),
    },
    days: t('days'),
    dayToday: t('dayToday', DAY),
    dayMarked: t('dayMarked', DAY),
    backToToday: t('backToToday', DAY),
    chooseDate: t('chooseDate'),
    noSubjects: {
      title: t('noSubjects.title'),
      text: t('noSubjects.text'),
      action: t('noSubjects.action'),
    },
    views: {
      label: t('views.label'),
      list: t('views.list'),
      swipe: t('views.swipe'),
    },
    swipe: {
      stamps: {
        right: t('swipe.stamps.right'),
        left: t('swipe.stamps.left'),
        down: t('swipe.stamps.down'),
        up: t('swipe.stamps.up'),
      },
      presentTwice: t('swipe.presentTwice'),
      next: t('swipe.next', NAME),
      allMarked: {
        title: t('swipe.allMarked.title'),
        text: t('swipe.allMarked.text', DAY),
      },
    },
  };
}

export async function subjectCopy(): Promise<SubjectCopy> {
  const [t, marking] = await Promise.all([getTranslations('attendance'), markingCopy()]);
  const left = { left: '{left}' };
  const percent = { percent: '{percent}' };
  return {
    ...marking,
    title: t('subject.title'),
    classes: t('classes.title'),
    notFound: {
      title: t('subject.notFound.title'),
      text: t('subject.notFound.text'),
      action: t('subject.notFound.action'),
    },
    archived: t('subject.archived'),
    counts: {
      present: t('subject.counts.present'),
      absent: t('subject.counts.absent'),
      held: t('subject.counts.held'),
      target: t('subject.counts.target'),
    },
    outlook: {
      canMiss: t('subject.outlook.canMiss', { ...left, count: '{count}' }),
      endsAt: t('subject.outlook.endsAt', { ...left, ...percent }),
      canMissLast: t('subject.outlook.canMissLast'),
      dontMissLast: t('subject.outlook.dontMissLast'),
      lastEndsAt: t('subject.outlook.lastEndsAt', percent),
      over: t('subject.outlook.over'),
      overAt: t('subject.outlook.overAt', percent),
    },
    history: {
      title: t('subject.history.title'),
      none: t('subject.history.none'),
      notMarked: t('subject.history.notMarked'),
      more: t('subject.history.more'),
    },
  };
}
