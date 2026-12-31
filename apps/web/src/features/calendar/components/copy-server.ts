import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { MascotLineCopy } from './copy';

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
