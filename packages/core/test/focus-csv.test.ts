import { describe, expect, test } from 'vitest';
import { focusSessionsCsv, safeCsvCell, toCsv } from '../src/focus/csv';
import type { FocusSessionRecord } from '../src/focus/timer';

describe('FOC-F-002 CSV export', () => {
  test.each(['=1+1', '+91 98', '-2', '@SUM(A1)', '\tcmd', '\rcmd'])(
    'SEC-S-016 a cell starting like %j gets a leading apostrophe',
    (value) => {
      expect(safeCsvCell(value)).toBe(`'${value}`);
    },
  );

  test('SEC-S-016 ordinary cells are unchanged', () => {
    expect(safeCsvCell('DSA')).toBe('DSA');
    expect(safeCsvCell('a=b')).toBe('a=b');
    expect(safeCsvCell('')).toBe('');
  });

  test('FOC-F-002 cells with commas, quotes or line breaks are quoted (RFC 4180)', () => {
    expect(toCsv([['a,b', 'say "hi"', 'two\nlines', 'plain']])).toBe(
      '"a,b","say ""hi""","two\nlines",plain\r\n',
    );
    expect(toCsv([['=cmd,x']])).toBe(`"'=cmd,x"\r\n`);
  });

  test('FOC-F-002 one row per session under a fixed header', () => {
    const session: FocusSessionRecord = {
      date: '2026-09-15',
      startedAt: '2026-09-15T03:30:00.000Z',
      kind: 'focus',
      subjectId: null,
      plannedSeconds: 1500,
      actualSeconds: 1500,
      completed: true,
    };
    const csv = focusSessionsCsv(
      [session, { ...session, subjectId: 'x', completed: false }],
      (id) => (id === null ? 'General' : '=HYPERLINK("evil")'),
    );
    expect(csv.split('\r\n')).toEqual([
      'date,started_at,kind,subject,planned_seconds,actual_seconds,completed',
      '2026-09-15,2026-09-15T03:30:00.000Z,focus,General,1500,1500,true',
      `2026-09-15,2026-09-15T03:30:00.000Z,focus,"'=HYPERLINK(""evil"")",1500,1500,false`,
      '',
    ]);
  });
});
