import 'server-only';
import { SLOT_ROOM_MAX_LENGTH } from '@attendo/core';
import { getTranslations } from 'next-intl/server';
import { sheetCopy } from '../../../lib/form-sheet/copy-server';
import { noSubjectsCopy } from '../../academics';
import type { TimetableCopy } from './copy';

const NAME = { name: '{name}' };
const TIME = { time: '{time}' };
const CHANGED = { ...NAME, ...TIME, day: '{day}' };

export async function timetableCopy(): Promise<TimetableCopy> {
  const [t, common, errors, sheet, noSubjects] = await Promise.all([
    getTranslations('timetable'),
    getTranslations('common'),
    getTranslations('errors'),
    sheetCopy(),
    noSubjectsCopy(),
  ]);
  return {
    ...sheet,
    title: t('title'),
    empty: { title: t('empty.title'), text: t('empty.text'), action: t('empty.action') },
    noSubjects,
    days: t('days'),
    noClasses: t('noClasses'),
    timeRange: common('timeRange', { start: '{start}', end: '{end}' }),
    editTitle: t('editTitle'),
    form: {
      subject: t('form.subject'),
      chooseSubject: t('form.chooseSubject'),
      weekday: t('form.weekday'),
      starts: t('form.starts'),
      ends: t('form.ends'),
      room: t('form.room'),
      overlaps: t('form.overlaps', { ...NAME, ...TIME }),
      overlapsNote: t('form.overlapsNote'),
      problems: {
        subjectId: t('form.problems.subjectId'),
        startsAt: t('form.problems.startsAt'),
        endsAt: t('form.problems.endsAt'),
        room: t('form.problems.room', { max: SLOT_ROOM_MAX_LENGTH }),
        'TT-401': errors('TT-401'),
      },
      delete: t('form.delete'),
    },
    added: t('added', CHANGED),
    saved: t('saved', CHANGED),
    deleted: t('deleted', NAME),
    undo: common('undo'),
  };
}
