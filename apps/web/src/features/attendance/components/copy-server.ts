import 'server-only';
import { getTranslations } from 'next-intl/server';
import { noSubjectsCopy } from '../../academics';
import { noClassesCopy } from '../../calendar';
import type { ClassesCopy, MarkingCopy, OverviewCopy, StateCopy, SubjectCopy } from './copy';

const DAY = { day: '{day}' };
const NAME = { name: '{name}' };
const COUNT = { count: '{count}' };
const TARGET = { target: '{target}' };

async function stateCopy(): Promise<StateCopy> {
  const [t, common, errors, settings] = await Promise.all([
    getTranslations('attendance'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
  ]);
  return {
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

async function markingCopy(): Promise<MarkingCopy> {
  const [t, common, state] = await Promise.all([
    getTranslations('attendance'),
    getTranslations('common'),
    stateCopy(),
  ]);
  const numbers = { ...NAME, percent: '{percent}', line: '{line}' };
  return {
    ...state,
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
      close: t('tones.close', TARGET),
      below: t('tones.below', TARGET),
    },
    lines: {
      canMiss: t('lines.canMiss', COUNT),
      canMissAny: t('lines.canMissAny'),
      dontMissNext: t('lines.dontMissNext'),
      attendNext: t('lines.attendNext', COUNT),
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
      undo: common('undo'),
    },
  };
}

export async function overviewCopy(): Promise<OverviewCopy> {
  const [t, subject, state, noSubjects, noClasses] = await Promise.all([
    getTranslations('attendance.overview'),
    getTranslations('attendance.subject'),
    stateCopy(),
    noSubjectsCopy(),
    noClassesCopy(),
  ]);
  const today = { ...COUNT, marked: '{marked}' };
  return {
    ...state,
    title: t('title'),
    noPercent: t('noPercent'),
    noSubjects,
    notBegun: t('notBegun'),
    allOnTrack: t('allOnTrack', COUNT),
    oneOnTrack: t('oneOnTrack'),
    below: t('below', { ...COUNT, ...TARGET }),
    oneBelow: t('oneBelow', TARGET),
    belowOwn: t('belowOwn', COUNT),
    oneBelowOwn: t('oneBelowOwn'),
    classesToday: t('classesToday', today),
    oneClassToday: t('oneClassToday', today),
    noClasses,
    lecturesLeft: t('lecturesLeft', COUNT),
    oneLectureLeft: t('oneLectureLeft'),
    lecturesOver: subject('outlook.over'),
  };
}

export async function classesCopy(): Promise<ClassesCopy> {
  const [t, common, marking, noSubjects] = await Promise.all([
    getTranslations('attendance.classes'),
    getTranslations('common'),
    markingCopy(),
    noSubjectsCopy(),
  ]);
  return {
    ...marking,
    title: t('title'),
    blocked: {
      beforeTerm: t('blocked.beforeTerm'),
      future: t('blocked.future'),
    },
    days: t('days'),
    dayToday: t('dayToday', DAY),
    dayMarked: t('dayMarked', DAY),
    dayEvents: t('dayEvents', { ...DAY, events: '{events}' }),
    backToToday: t('backToToday', DAY),
    chooseDate: t('chooseDate'),
    timeRange: common('timeRange', { start: '{start}', end: '{end}' }),
    folded: { today: t('folded.today', COUNT), otherDay: t('folded.otherDay', COUNT) },
    noSubjects,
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
        classes: t('swipe.allMarked.classes', DAY),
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
      canMiss: t('subject.outlook.canMiss', { ...left, ...COUNT }),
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
