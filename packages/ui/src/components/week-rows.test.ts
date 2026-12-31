import { describe, expect, it } from 'vitest';
import { inLanes, weekRows } from './week-rows';

// The arithmetic of the week's grid (TT-F-001). How it looks, and that a class is level with its
// hour, is e2e/calendar.spec.ts's.

const at = (start: number, end: number) => ({ start, end });

describe('TT-F-001 the rows of the week', () => {
  it('TT-F-001 run from the first hour to the last, broken where a class starts or ends', () => {
    const { hours, template, lineAt } = weekRows([at(560, 610), at(630, 680)]);
    expect(hours).toEqual([9, 10, 11]);
    // 9:00, 9:20, 10:00, 10:10, 10:30, 11:00, 11:20, 12:00.
    expect(template.match(/\d+(?= \*)/gu)).toEqual(['20', '40', '10', '20', '30', '20', '40']);
    expect([540, 560, 610, 630, 680, 720].map(lineAt)).toEqual([1, 2, 4, 5, 7, 8]);
  });

  it('TT-F-001 a class that ends on the hour brings no hour after it', () => {
    expect(weekRows([at(540, 600)])).toMatchObject({
      hours: [9],
      template: 'minmax(calc(60 * var(--ui-minute)), auto)',
    });
  });

  it('TT-F-001 a week without classes has no hours, and one row for the words that say so', () => {
    expect(weekRows([])).toMatchObject({ hours: [], template: 'auto' });
  });
});

describe('5.4 classes that overlap', () => {
  it('5.4 stand side by side, and one that follows takes the first free lane', () => {
    const [long, second, third, later] = [at(540, 660), at(600, 630), at(630, 690), at(690, 740)];
    expect(inLanes([later, third, second, long])).toEqual({
      lanes: 2,
      placed: [
        { item: long, lane: 0, alone: false },
        { item: second, lane: 1, alone: false },
        { item: third, lane: 1, alone: false },
        { item: later, lane: 0, alone: true },
      ],
    });
  });

  it('5.4 one that starts as another ends has the whole width', () => {
    const { placed, lanes } = inLanes([at(540, 590), at(590, 640)]);
    expect(lanes).toBe(1);
    expect(placed.every(({ alone }) => alone)).toBe(true);
  });
});
