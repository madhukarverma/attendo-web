import 'server-only';
import { getTranslations } from 'next-intl/server';
import { deviceCopy } from '../../../lib/device-copy-server';
import type { ExamsCopy, KindsCopy, MascotLineCopy, NextClassCopy, NoClassesCopy } from './copy';

const TITLE = { title: '{title}' };
const DAY_OF = { ...TITLE, day: '{day}', of: '{of}' };

export async function mascotLineCopy(): Promise<MascotLineCopy> {
  const t = await getTranslations('calendar.line');
  return {
    classes_start: t('classes_start'),
    classes_end: t('classes_end'),
    holiday: t('holiday', TITLE),
    exam: t('exam', TITLE),
    examDay: t('examDay', DAY_OF),
    event: t('event', TITLE),
    eventDay: t('eventDay', DAY_OF),
    deadline: t('deadline', TITLE),
    weekend: t('weekend'),
    tomorrow: t('tomorrow', TITLE),
    upcoming: t('upcoming', { ...TITLE, count: '{count}' }),
  };
}

export async function noClassesCopy(): Promise<NoClassesCopy> {
  const t = await getTranslations('calendar.noClasses');
  return {
    holiday: t('holiday', TITLE),
    weekend: t('weekend'),
    notStarted: t('notStarted'),
    ended: t('ended'),
    free: t('free'),
  };
}

export async function kindsCopy(): Promise<KindsCopy> {
  const t = await getTranslations('calendar.kinds');
  return {
    holiday: t('holiday'),
    exam: t('exam'),
    classes_start: t('classes_start'),
    classes_end: t('classes_end'),
    event: t('event'),
    deadline: t('deadline'),
    weekend: t('weekend'),
  };
}

export async function nextClassCopy(): Promise<NextClassCopy> {
  const [t, timetable, device, noClasses] = await Promise.all([
    getTranslations('calendar.nextClass'),
    getTranslations('timetable.empty'),
    deviceCopy(),
    noClassesCopy(),
  ]);
  const name = { name: '{name}' };
  const room = { room: '{room}' };
  const start = { start: '{start}' };
  const end = { end: '{end}' };
  return {
    ...device,
    title: t('title'),
    open: t('open'),
    now: t('now', { ...name, ...room, ...end }),
    next: t('next', { ...name, ...room, ...start }),
    nowNoRoom: t('nowNoRoom', { ...name, ...end }),
    nextNoRoom: t('nextNoRoom', { ...name, ...start }),
    over: t('over'),
    noClasses,
    empty: { text: timetable('text'), action: timetable('action') },
  };
}

export async function examsCopy(): Promise<ExamsCopy> {
  const [t, common, device, kinds] = await Promise.all([
    getTranslations('calendar.exams'),
    getTranslations('common'),
    deviceCopy(),
    kindsCopy(),
  ]);
  return {
    ...device,
    title: t('title'),
    open: t('open'),
    none: t('none'),
    kinds,
    today: t('today'),
    running: t('running'),
    tomorrow: t('tomorrow'),
    inDays: t('inDays', { count: '{count}' }),
    days: common('timeRange', { start: '{start}', end: '{end}' }),
  };
}
