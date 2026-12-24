import 'server-only';
import type { SubjectProblem } from '@attendo/core';
import { getTranslations } from 'next-intl/server';
import type { OnboardingCopy, ShownCode } from './copy';

const CODES: readonly ShownCode[] = [
  'SYS-500',
  'SYS-900',
  'SYNC-201',
  'SYNC-202',
  'SYNC-203',
  'SYNC-204',
];
const PROBLEMS: readonly SubjectProblem[] = [
  'required',
  'too_long',
  'invalid_type',
  'unknown_course',
  'unknown_slot',
  'invalid_elective',
  'duplicate_elective',
  'duplicate_code',
  'no_subjects',
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export async function onboardingCopy(): Promise<OnboardingCopy> {
  const t = await getTranslations('onboarding');
  const common = await getTranslations('common');
  const errors = await getTranslations('errors');
  const step = (n: number) => t('progress', { step: n, count: 4 });
  return {
    title: t('title'),
    retry: common('retry'),
    progress: [step(1), step(2), step(3), step(4)],
    continue: t('continue'),
    back: t('back'),
    reportProblem: t('reportProblem'),
    errors: Object.fromEntries(CODES.map((code) => [code, errors(code)])) as Record<
      ShownCode,
      string
    >,
    college: {
      title: t('college.title'),
      lead: t('college.lead'),
      legend: t('college.legend'),
      emptyTitle: t('college.emptyTitle'),
      emptyText: t('college.emptyText'),
    },
    semester: {
      title: t('semester.title'),
      lead: t('semester.lead'),
      programme: t('semester.programme'),
      programmeNamed: t('semester.programmeNamed', { name: '{name}' }),
      semester: t('semester.semester'),
      names: ROMAN.map((roman) => t('semester.name', { roman })),
      emptyTitle: t('semester.emptyTitle'),
      emptyText: t('semester.emptyText'),
    },
    subjects: {
      title: t('subjects.title'),
      lead: t('subjects.lead'),
      courses: t('subjects.courses'),
      noCourses: t('subjects.noCourses'),
      electiveLegend: t('subjects.electiveLegend', { slot: '{slot}' }),
      notDecided: t('subjects.notDecided'),
      added: t('subjects.added'),
      addTitle: t('subjects.addTitle'),
      addOpen: t('subjects.addOpen'),
      name: t('subjects.name'),
      code: t('subjects.code'),
      type: t('subjects.type'),
      types: {
        theory: t('subjects.types.theory'),
        lab: t('subjects.types.lab'),
        other: t('subjects.types.other'),
      },
      add: t('subjects.add'),
      remove: t('subjects.remove'),
      removeNamed: t('subjects.removeNamed', { name: '{name}' }),
      problems: Object.fromEntries(
        PROBLEMS.map((problem) => [problem, t(`subjects.problems.${problem}`)]),
      ) as Record<SubjectProblem, string>,
    },
    group: {
      title: t('group.title'),
      lead: t('group.lead'),
      text: t('group.text'),
      finish: t('group.finish'),
    },
  };
}
