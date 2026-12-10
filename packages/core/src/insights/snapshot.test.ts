import { attendanceStatus } from './snapshot';
import { dlco, dsa, lab, maths, os, snapshot } from './test-snapshots';

describe('5.1 status line as data (report and stats rows)', () => {
  test('INS-F-001 on track with skips left: "Can miss N"', () => {
    expect(attendanceStatus(dsa)).toEqual({ kind: 'can_miss', count: 5 });
  });

  test('INS-F-001 on track with no skips left: "Don\'t miss the next class"', () => {
    expect(attendanceStatus(maths)).toEqual({ kind: 'dont_miss' });
    expect(attendanceStatus(snapshot())).toEqual({ kind: 'dont_miss' });
  });

  test('INS-F-001 below target: "Attend the next N"', () => {
    expect(attendanceStatus(os)).toEqual({ kind: 'attend_next', count: 8 });
    expect(attendanceStatus(dlco)).toEqual({ kind: 'attend_next', count: 20 });
  });

  test('INS-F-001 unreachable: "Target can\'t be reached"', () => {
    expect(attendanceStatus(lab)).toEqual({ kind: 'unreachable' });
  });

  test('INS-F-001 a target of 0 can miss without limit', () => {
    const anything = snapshot({ targetPercent: 0, classesCanSkip: 'unlimited' });
    expect(attendanceStatus(anything)).toEqual({ kind: 'can_miss', count: 'unlimited' });
  });
});
