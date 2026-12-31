import 'server-only';
import { getTranslations } from 'next-intl/server';
import { deviceCopy } from '../../../lib/device-copy-server';
import { sheetCopy } from '../../../lib/form-sheet/copy-server';
import type {
  CalendarCopy,
  ExamsCopy,
  KindsCopy,
  MascotLineCopy,
  NextClassCopy,
  NoClassesCopy,
} from './copy';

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

async function kindsCopy(): Promise<KindsCopy> {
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

export async function calendarCopy(): Promise<CalendarCopy> {
  const [t, common, errors, sheet, kinds] = await Promise.all([
    getTranslations('calendar'),
    getTranslations('common'),
    getTranslations('errors'),
    sheetCopy(),
    kindsCopy(),
  ]);
  return {
    ...sheet,
    title: t('title'),
    noCollege: {
      title: t('noCollege.title'),
      text: t('noCollege.text'),
      action: t('noCollege.action'),
    },
    month: {
      previous: t('month.previous'),
      next: t('month.next'),
      today: t('month.today'),
      day: t('month.day', { day: '{day}', events: '{events}' }),
      event: t('month.event', { ...TITLE, kind: '{kind}' }),
      legend: t('month.legend'),
    },
    kinds,
    agenda: {
      today: t('agenda.today', { day: '{day}' }),
      classes: t('agenda.classes'),
      noTimetable: t('agenda.noTimetable'),
      addClasses: t('agenda.addClasses'),
      noClasses: {
        holiday: t('agenda.noClasses.holiday', TITLE),
        weekend: t('agenda.noClasses.weekend'),
        notStarted: t('agenda.noClasses.notStarted'),
        ended: t('agenda.noClasses.ended'),
        free: t('agenda.noClasses.free'),
      },
      events: t('agenda.events'),
      noEvents: t('agenda.noEvents'),
      official: t('agenda.official'),
      personal: t('agenda.personal'),
      range: common('timeRange', { start: '{start}', end: '{end}' }),
      edit: t('agenda.edit'),
      editNamed: t('agenda.editNamed', TITLE),
      mark: t('agenda.mark'),
    },
    events: {
      add: t('event.add'),
      addTitle: t('event.addTitle'),
      editTitle: t('event.editTitle'),
      added: t('event.added', TITLE),
      saved: t('event.saved', TITLE),
      deleted: t('event.deleted', TITLE),
      deletedElsewhere: t('event.deletedElsewhere', TITLE),
      undo: common('undo'),
    },
    form: {
      title: t('event.title'),
      kind: t('event.kind'),
      startsOn: t('event.startsOn'),
      endsOn: t('event.endsOn'),
      note: t('event.note'),
      holidayNote: t('event.holidayNote'),
      delete: t('event.delete'),
      problems: {
        noTitle: t('event.problems.noTitle'),
        longTitle: t('event.problems.longTitle'),
        noDate: t('event.problems.noDate'),
        dateRange: t('event.problems.dateRange'),
        longNote: t('event.problems.longNote'),
        'CAL-411': errors('CAL-411'),
      },
    },
  };
}
