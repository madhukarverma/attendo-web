import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { KindsCopy, MascotLineCopy, NoClassesCopy } from './copy';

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
