// Where each class stands in the week's grid (week-grid.tsx): the rows for the time of day, and
// side by side where classes overlap, which a timetable may hold (spec 5.4).

/** A class's time, in minutes since midnight. */
export interface Timed {
  start: number;
  end: number;
}

/**
 * The grid's rows, from the hour the first class starts in to the hour the last one ends in: one
 * from each hour, start or end to the next. A row is as high as its minutes, or higher where words
 * need the room, and then so in every column.
 */
export function weekRows(classes: readonly Timed[]) {
  const first = Math.floor(Math.min(...classes.map(({ start }) => start)) / 60);
  const last = Math.ceil(Math.max(...classes.map(({ end }) => end)) / 60);
  const hours: number[] = [];
  for (let hour = first; hour < last; hour += 1) hours.push(hour);
  const moments = [...hours, last].map((hour) => hour * 60);
  const edges = classes.flatMap(({ start, end }) => [start, end]);
  const lines = [...new Set([...moments, ...edges])].sort((a, b) => a - b);
  const heights = lines
    .slice(1)
    .map((line, before) => `calc(${String(line - (lines[before] ?? 0))} * var(--ui-minute))`);
  return {
    hours,
    /** For `grid-template-rows`. A week without classes has one row, to say so in. */
    template: heights.map((height) => `minmax(${height}, auto)`).join(' ') || 'auto',
    /** The number of the line at an hour, or at a class's start or end. */
    lineAt: (minute: number) => lines.indexOf(minute) + 1,
  };
}

/** A day's classes by time, each in the first lane that is free, and how many lanes that takes. */
export function inLanes<T extends Timed>(classes: readonly T[]) {
  const ends: number[] = [];
  const placed = [...classes]
    .sort((a, b) => a.start - b.start || a.end - b.end)
    .map((item) => {
      const free = ends.findIndex((end) => end <= item.start);
      const lane = free < 0 ? ends.length : free;
      ends[lane] = item.end;
      return {
        item,
        lane,
        /** Nothing overlaps it: it has the day's whole width. */
        alone: !classes.some(
          (other) => other !== item && other.start < item.end && item.start < other.end,
        ),
      };
    });
  return { placed, lanes: Math.max(ends.length, 1) };
}
