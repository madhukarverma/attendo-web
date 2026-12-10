import { isAtRisk, riskList, sortSubjectStats, type SubjectInsight } from './risk';
import { dlco, dsa, lab, maths, os, snapshot } from './test-snapshots';
import type { Projection } from './projection';

const below: Projection = {
  remaining: 10,
  source: 'timetable',
  rateFrom: 'recent',
  percent: 74,
  display: '74',
  belowTarget: true,
};

const fresh = snapshot({ subjectId: 'oop', name: 'OOP' }); // nothing held yet
const slipping = snapshot({ ...maths, subjectId: 'dbms', name: 'DBMS' });

const insights: SubjectInsight[] = [
  { snapshot: dsa, projection: null },
  { snapshot: os, projection: null },
  { snapshot: maths, projection: null },
  { snapshot: dlco, projection: null },
  { snapshot: lab, projection: null },
  { snapshot: fresh, projection: null },
  { snapshot: slipping, projection: below },
];

const names = (list: SubjectInsight[]) => list.map((insight) => insight.snapshot.name);

describe('5.10 risk list (INS-F-001)', () => {
  test('INS-F-001 at risk: below target now, or projected below target', () => {
    expect(isAtRisk({ snapshot: os, projection: null })).toBe(true);
    expect(isAtRisk({ snapshot: slipping, projection: below })).toBe(true);
    expect(isAtRisk({ snapshot: dsa, projection: null })).toBe(false);
    expect(isAtRisk({ snapshot: dsa, projection: { ...below, belowTarget: false } })).toBe(false);
  });

  test('INS-F-001 sorted by classesNeeded, descending, unreachable first (plan D7)', () => {
    expect(names(riskList(insights))).toEqual(['Python Lab', 'DLCO', 'OS', 'DBMS']);
  });

  test('INS-F-001 ties are broken by name, A to Z', () => {
    const a = snapshot({ ...os, subjectId: 'a', name: 'Algorithms' });
    const b = snapshot({ ...os, subjectId: 'b', name: 'b-tree lab' });
    const twins = [b, os, a].map((s) => ({ snapshot: s, projection: null }));
    expect(names(riskList(twins))).toEqual(['Algorithms', 'b-tree lab', 'OS']);
    const unreachable = [lab, { ...lab, subjectId: 'c', name: 'C Lab' }].map((s) => ({
      snapshot: s,
      projection: null,
    }));
    expect(names(riskList(unreachable))).toEqual(['C Lab', 'Python Lab']);
  });

  test('INS-F-001 nobody at risk gives an empty list', () => {
    expect(riskList([{ snapshot: dsa, projection: null }])).toEqual([]);
  });
});

describe('STAT-F-001 sort control', () => {
  test('STAT-F-001 by name, A to Z', () => {
    expect(names(sortSubjectStats(insights, 'name'))).toEqual([
      'DBMS',
      'DLCO',
      'DSA',
      'Maths',
      'OOP',
      'OS',
      'Python Lab',
    ]);
  });

  test('STAT-F-001 by percent, lowest first, nothing held last', () => {
    expect(names(sortSubjectStats(insights, 'percent'))).toEqual([
      'DLCO',
      'OS',
      'DBMS',
      'Maths',
      'Python Lab',
      'DSA',
      'OOP',
    ]);
  });

  test('STAT-F-001 by risk: the risk list, then the rest by name (plan clarification g)', () => {
    expect(names(sortSubjectStats(insights, 'risk'))).toEqual([
      'Python Lab',
      'DLCO',
      'OS',
      'DBMS',
      'DSA',
      'Maths',
      'OOP',
    ]);
  });

  test('STAT-F-001 equal names and percents keep a stable order', () => {
    const one = snapshot({ ...os, subjectId: 'os-2' });
    const two = snapshot({ ...os, subjectId: 'os-1' });
    const ids = sortSubjectStats(
      [one, two].map((s) => ({ snapshot: s, projection: null })),
      'percent',
    ).map((insight) => insight.snapshot.subjectId);
    expect(ids).toEqual(['os-1', 'os-2']);
  });

  test('STAT-F-001 sorting never changes the input', () => {
    const before = names(insights);
    sortSubjectStats(insights, 'percent');
    expect(names(insights)).toEqual(before);
  });
});
