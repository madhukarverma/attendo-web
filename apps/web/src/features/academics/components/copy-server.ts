import 'server-only';
import { getTranslations } from 'next-intl/server';
import { onboardingCopy, type OnboardingCopy } from '../../onboarding';
import type {
  AcademicsCopy,
  NextSemesterCopy,
  NoSubjectsCopy,
  SubjectFormCopy,
  SubjectsCopy,
} from './copy';

const KEEP_NAME = { name: '{name}' };
const KEEP_SEMESTER = { semester: '{semester}' };

async function subjectFormCopy({ subjects }: OnboardingCopy): Promise<SubjectFormCopy> {
  const t = await getTranslations('academics.form');
  const { name, code, type, types, problems } = subjects;
  return {
    name,
    code,
    type,
    types,
    problems,
    target: t('target'),
    targetNote: t('targetNote', { percent: '{percent}' }),
    lectureHours: t('lectureHours'),
    lectureHoursNote: t('lectureHoursNote'),
    credits: t('credits'),
    colour: t('colour'),
    colours: [
      t('colours.blue'),
      t('colours.orange'),
      t('colours.teal'),
      t('colours.amber'),
      t('colours.pink'),
      t('colours.green'),
      t('colours.violet'),
      t('colours.red'),
    ],
    save: t('save'),
    cancel: t('cancel'),
  };
}

export async function subjectsCopy(): Promise<SubjectsCopy> {
  const [t, common, errors, settings, steps] = await Promise.all([
    getTranslations('academics'),
    getTranslations('common'),
    getTranslations('errors'),
    getTranslations('settings'),
    onboardingCopy(),
  ]);
  return {
    subjects: {
      title: t('subjects.title'),
      lead: t('subjects.lead', KEEP_SEMESTER),
      noneYet: t('subjects.noneYet'),
      none: t('subjects.none'),
      add: t('subjects.add'),
      addTitle: t('subjects.addTitle'),
      editTitle: t('subjects.editTitle'),
      edit: t('subjects.edit'),
      archive: t('subjects.archive'),
      restore: t('subjects.restore'),
      archived: t('subjects.archived'),
      editNamed: t('subjects.editNamed', KEEP_NAME),
      archiveNamed: t('subjects.archiveNamed', KEEP_NAME),
      restoreNamed: t('subjects.restoreNamed', KEEP_NAME),
      added: t('subjects.added', KEEP_NAME),
      addedMany: t('subjects.addedMany', { count: '{count}' }),
      saved: t('subjects.saved', KEEP_NAME),
      archivedOne: t('subjects.archivedOne', KEEP_NAME),
      restoredOne: t('subjects.restoredOne', KEEP_NAME),
    },
    form: await subjectFormCopy(steps),
    courses: {
      title: t('courses.title'),
      thisSemester: steps.subjects.courses,
      electives: t('courses.electives'),
      semesters: steps.semester.names,
      none: t('courses.none'),
      archived: t('courses.archived'),
      back: steps.back,
      add: t('courses.add'),
    },
    close: common('close'),
    failed: errors('SYS-900'),
    retry: common('retry'),
    reportProblem: settings('reportProblem'),
  };
}

export async function noSubjectsCopy(): Promise<NoSubjectsCopy> {
  const t = await getTranslations('academics.noSubjects');
  return { title: t('title'), text: t('text'), action: t('action') };
}

export async function academicsCopy(): Promise<AcademicsCopy> {
  const [t, common, subjects] = await Promise.all([
    getTranslations('academics'),
    getTranslations('common'),
    subjectsCopy(),
  ]);
  return {
    ...subjects,
    context: {
      title: t('context.title'),
      college: t('context.college'),
      programme: t('context.programme'),
      semester: t('context.semester'),
      note: t('context.note'),
      change: t('context.change'),
      changeCollege: t('context.changeCollege'),
      save: t('context.save'),
      cancel: t('context.cancel'),
    },
    pick: { title: t('pick.title'), lead: t('pick.lead'), save: t('pick.save') },
    move: {
      action: t('move.action'),
      title: t('move.title', KEEP_SEMESTER),
      lead: t('move.lead', KEEP_SEMESTER),
      doneTitle: t('move.doneTitle', KEEP_SEMESTER),
      done: t('move.done', KEEP_SEMESTER),
    },
    loading: common('loading'),
    stillLoading: common('stillLoading'),
  };
}

export async function nextSemesterCopy(): Promise<NextSemesterCopy> {
  const [t, steps] = await Promise.all([getTranslations('academics.next'), onboardingCopy()]);
  return {
    starts: t('starts', { ...KEEP_SEMESTER, day: '{day}' }),
    started: t('started', { ...KEEP_SEMESTER, day: '{day}' }),
    text: t('text'),
    setUp: t('setUp', KEEP_SEMESTER),
    later: t('later'),
    semesters: steps.semester.names,
  };
}
