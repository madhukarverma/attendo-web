import 'server-only';
import { getTranslations } from 'next-intl/server';
import { onboardingCopy } from '../../onboarding';
import type { AcademicsCopy, SubjectFormCopy } from './copy';

const KEEP_NAME = { name: '{name}' };

async function subjectFormCopy(): Promise<SubjectFormCopy> {
  const [t, { subjects }] = await Promise.all([
    getTranslations('academics.form'),
    onboardingCopy(),
  ]);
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

export async function academicsCopy(): Promise<AcademicsCopy> {
  const t = await getTranslations('academics');
  const common = await getTranslations('common');
  const errors = await getTranslations('errors');
  const settings = await getTranslations('settings');
  return {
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
    subjects: {
      title: t('subjects.title'),
      lead: t('subjects.lead', { semester: '{semester}' }),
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
      saved: t('subjects.saved', KEEP_NAME),
      archivedOne: t('subjects.archivedOne', KEEP_NAME),
      restoredOne: t('subjects.restoredOne', KEEP_NAME),
    },
    form: await subjectFormCopy(),
    loading: common('loading'),
    stillLoading: common('stillLoading'),
    failed: errors('SYS-900'),
    reportProblem: settings('reportProblem'),
  };
}
