/**
 * GRP-F-040 teacher view and GRP-P-001. Per course, an aggregate over the members who turned on
 * "Share my attendance with my class's teachers". The real aggregate runs in SQL (an RPC that
 * returns only these numbers, PERF-N-012); this is the reference the pgTAP vectors are checked
 * against. Teachers never see individual students.
 */

/** GRP-P-001: nothing is shown below 5 sharers. */
export const MIN_SHARERS = 5;

/** Bucket lower bounds: < 60, 60-70, 70-75, 75-85, >= 85. */
export const BUCKET_LOWER_BOUNDS = [0, 60, 70, 75, 85] as const;

const EPSILON = 1e-9;

/** The bucket a percent falls in, 0 to 4. A bound belongs to the bucket above it. */
export function bucketIndex(percent: number): number {
  let index = 0;
  BUCKET_LOWER_BOUNDS.forEach((bound, i) => {
    if (percent + EPSILON >= bound) index = i;
  });
  return index;
}

export type CourseAggregate =
  | { kind: 'not_enough' }
  | {
      kind: 'ok';
      sharers: number;
      averagePercent: number;
      buckets: [number, number, number, number, number];
      belowMinimum: number;
    };

/**
 * `percents` holds one value per sharing member who has at least one held class of the course
 * (5.1 percent). Members with nothing held yet are left out, so they neither drag the average
 * down nor count towards the 5 (decision D8). `minimumPercent` is the institution's
 * `min_attendance_percent` (75 at NIT Trichy, ACAD-F-001).
 */
export function aggregateCourse(
  percents: readonly number[],
  minimumPercent: number,
): CourseAggregate {
  if (percents.length < MIN_SHARERS) return { kind: 'not_enough' };
  const indexes = percents.map(bucketIndex);
  const inBucket = (bucket: number): number => indexes.filter((index) => index === bucket).length;
  const buckets: [number, number, number, number, number] = [
    inBucket(0),
    inBucket(1),
    inBucket(2),
    inBucket(3),
    inBucket(4),
  ];
  const sum = percents.reduce((total, percent) => total + percent, 0);
  const belowMinimum = percents.filter((percent) => percent + EPSILON < minimumPercent).length;
  return {
    kind: 'ok',
    sharers: percents.length,
    averagePercent: sum / percents.length,
    buckets,
    belowMinimum,
  };
}
