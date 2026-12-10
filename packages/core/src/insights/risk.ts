// Spec 5.10 risk list and the STAT-F-001 sort control (plan D7, clarification g).
import type { Projection } from './projection';
import type { AttendanceSnapshot } from './snapshot';

export interface SubjectInsight {
  readonly snapshot: AttendanceSnapshot;
  readonly projection: Projection | null;
}

export type StatsSort = 'name' | 'percent' | 'risk';

/** At risk: below target now, or projected to finish below it. */
export function isAtRisk(insight: SubjectInsight): boolean {
  return !insight.snapshot.isOnTrack || insight.projection?.belowTarget === true;
}

const collator = new Intl.Collator('en-IN', { sensitivity: 'base', numeric: true });

function byName(a: SubjectInsight, b: SubjectInsight): number {
  return (
    collator.compare(a.snapshot.name, b.snapshot.name) ||
    collator.compare(a.snapshot.subjectId, b.snapshot.subjectId)
  );
}

function neededRank(insight: SubjectInsight): number {
  const needed = insight.snapshot.classesNeeded;
  return needed === 'unreachable' ? Number.POSITIVE_INFINITY : needed;
}

/** classesNeeded descending, "unreachable" first, then name A to Z. */
function byRisk(a: SubjectInsight, b: SubjectInsight): number {
  const difference = neededRank(b) - neededRank(a);
  if (difference !== 0 && !Number.isNaN(difference)) {
    return difference;
  }
  return byName(a, b);
}

/** Spec 5.10: subjects below target now or by projection, sorted by classesNeeded, descending. */
export function riskList(insights: readonly SubjectInsight[]): SubjectInsight[] {
  return insights.filter(isAtRisk).sort(byRisk);
}

/**
 * STAT-F-001 sort control.
 * - name: A to Z.
 * - percent: lowest first; subjects with nothing held yet go last.
 * - risk: the risk list's order, then the other subjects by name.
 */
export function sortSubjectStats(
  insights: readonly SubjectInsight[],
  by: StatsSort,
): SubjectInsight[] {
  const list = [...insights];
  switch (by) {
    case 'name':
      return list.sort(byName);
    case 'percent':
      return list.sort((a, b) => {
        const aEmpty = a.snapshot.held === 0;
        const bEmpty = b.snapshot.held === 0;
        if (aEmpty !== bEmpty) {
          return aEmpty ? 1 : -1;
        }
        return a.snapshot.percent - b.snapshot.percent || byName(a, b);
      });
    case 'risk':
      return [...riskList(list), ...list.filter((insight) => !isAtRisk(insight)).sort(byName)];
  }
}
