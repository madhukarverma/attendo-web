import { describe, expect, test } from 'vitest';
import { exportTable } from './export';
import {
  IMPORT_LIMITS,
  checkImportFileSize,
  classifyImportFile,
  isReadableManifest,
  matchesExportHeader,
  planImport,
  type ImportContext,
  type ImportFile,
  type Row,
} from './import';
import type { PersonalTable } from './catalogue';

const USER = '0190f3a0-0000-7000-8000-0000000000aa';
const S1 = '0190f3a0-0000-7000-8000-000000000001';
const S2 = '0190f3a0-0000-7000-8000-000000000002';
const S3 = '0190f3a0-0000-7000-8000-000000000003';
const T1 = '2026-09-15T03:30:00.000Z';
const T2 = '2026-09-16T03:30:00.000Z';

/** A stand-in for UUID v5: deterministic and UUID-shaped. */
function fakeV5(name: string): string {
  let hash = 0x811c9dc5;
  for (const char of name) {
    hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, '0');
  return `${hex}-0000-5000-8000-${hex}0000`;
}

const context: ImportContext = {
  userId: USER,
  uuidV5: fakeV5,
  validate: (table, row) => {
    if (table === 'subjects' && (typeof row.name !== 'string' || row.name.length > 80)) {
      return { ok: false, column: 'name' };
    }
    if (table === 'reminders' && row.title === null) {
      return { ok: false, column: null };
    }
    return { ok: true, row };
  },
};

function subject(id: string, name: string, extra: Partial<Row> = {}): Row {
  return {
    id,
    user_id: USER,
    term_id: null,
    course_id: null,
    name,
    code: 'CA711',
    type: 'theory',
    target_percent: 75,
    lecture_hours: null,
    credits: 3,
    color_index: 0,
    archived_at: null,
    client_updated_at: T1,
    deleted_at: null,
    ...extra,
  };
}

function mark(subjectId: string, date: string, extra: Partial<Row> = {}): Row {
  return {
    id: fakeV5(`${USER}|${subjectId}|${date}`),
    user_id: USER,
    subject_id: subjectId,
    date,
    status: 'present',
    sessions: 1,
    client_updated_at: T1,
    deleted_at: null,
    ...extra,
  };
}

/** Exported cells as papaparse reads them back with `header: true`. */
function asFile(table: PersonalTable, rows: Row[], name = `${table}.csv`): ImportFile {
  const [header = [], ...body] = exportTable(table, rows);
  return {
    name,
    table,
    rows: body.map((cells) => Object.fromEntries(header.map((key, i) => [key, cells[i]]))),
  };
}

function rawFile(table: PersonalTable, rows: Record<string, string | undefined>[]): ImportFile {
  return { name: `${table}.csv`, table, rows };
}

describe('DATA-F-002 merge', () => {
  test('DATA-F-002 journey 12: export, delete a subject, import with Merge, data restored', () => {
    const before = { subjects: [subject(S1, 'DSA')], attendance_marks: [mark(S1, '2026-09-14')] };
    const files = [
      asFile('subjects', before.subjects),
      asFile('attendance_marks', before.attendance_marks),
    ];
    const afterDelete = {
      subjects: [subject(S1, 'DSA', { deleted_at: T2, client_updated_at: T2 })],
      attendance_marks: before.attendance_marks,
    };

    const plan = planImport({ files, device: afterDelete, context });

    const [subjects, marks] = plan.tables;
    expect(subjects?.counts).toMatchObject({ inFile: 1, added: 1, skipped: 0 });
    expect(subjects?.upserts).toEqual([
      expect.objectContaining({ id: S1, name: 'DSA', user_id: USER, deleted_at: null }),
    ]);
    expect(marks?.counts).toMatchObject({ inFile: 1, unchanged: 1, added: 0 });
    expect(plan.hasSkipped).toBe(false);
  });

  test('DATA-F-002 the newer copy wins a conflict, and the preview lists it', () => {
    const device = {
      subjects: [
        subject(S1, 'DSA', { client_updated_at: T1 }),
        subject(S2, 'OS', { client_updated_at: T2 }),
      ],
    };
    const file = asFile('subjects', [
      subject(S1, 'Data Structures', { client_updated_at: T2 }),
      subject(S2, 'Operating Systems', { client_updated_at: T1 }),
    ]);

    const [plan] = planImport({ files: [file], device, context }).tables;

    expect(plan?.counts).toMatchObject({ updated: 1, keptOnDevice: 1 });
    expect(plan?.upserts.map((row) => row.name)).toEqual(['Data Structures']);
    expect(plan?.conflicts).toEqual([
      { id: S1, winner: 'file' },
      { id: S2, winner: 'device' },
    ]);
  });

  test('DATA-F-002 a tie keeps the copy on this device', () => {
    const device = { subjects: [subject(S1, 'DSA')] };
    const [plan] = planImport({
      files: [asFile('subjects', [subject(S1, 'Renamed')])],
      device,
      context,
    }).tables;
    expect(plan?.counts.keptOnDevice).toBe(1);
    expect(plan?.upserts).toEqual([]);
  });

  test('DATA-F-002 a row without client_updated_at loses to the device copy', () => {
    const device = { subjects: [subject(S1, 'DSA')] };
    const file = asFile('subjects', [subject(S1, 'Renamed', { client_updated_at: null })]);
    const [plan] = planImport({ files: [file], device, context }).tables;
    expect(plan?.conflicts).toEqual([{ id: S1, winner: 'device' }]);
  });

  test('DATA-F-002 the same values written differently are unchanged', () => {
    const device = {
      subjects: [subject(S1, 'DSA', { credits: 3 })],
      timetable_slots: [
        {
          id: S2,
          subject_id: S1,
          weekday: 1,
          starts_at: '09:00:00',
          ends_at: '09:50:00',
          room: null,
          client_updated_at: T1,
        },
      ],
    };
    const files = [
      rawFile('subjects', [
        { ...asFile('subjects', [subject(S1, 'DSA')]).rows[0], credits: '3.0' },
      ]),
      rawFile('timetable_slots', [
        {
          id: S2,
          subject_id: S1,
          weekday: '1',
          starts_at: '09:00',
          ends_at: '09:50',
          room: '',
          client_updated_at: T2,
        },
      ]),
    ];
    const plan = planImport({ files, device, context });
    expect(plan.tables.map((table) => table.counts.unchanged)).toEqual([1, 1]);
  });

  test('DATA-F-002 tables are planned parents first, whatever order the files come in', () => {
    const files = [
      asFile('attendance_marks', [mark(S1, '2026-09-14')]),
      asFile('subjects', [subject(S1, 'DSA')]),
    ];
    const plan = planImport({ files, device: {}, context });
    expect(plan.tables.map((table) => table.table)).toEqual(['subjects', 'attendance_marks']);
    expect(plan.tables[1]?.counts.added).toBe(1);
  });
});

describe('DATA-F-002 replace this table', () => {
  test('DATA-F-002 rows missing from the file are removed, conflicts are not asked', () => {
    const device = {
      subjects: [
        subject(S1, 'DSA'),
        subject(S2, 'OS', { client_updated_at: T2 }),
        subject(S3, 'Networks'),
      ],
    };
    const file = asFile('subjects', [
      subject(S1, 'DSA'),
      subject(S2, 'Operating Systems', { client_updated_at: T1 }),
    ]);

    const [plan] = planImport({
      files: [file],
      device,
      modes: { subjects: 'replace' },
      context,
    }).tables;

    expect(plan?.mode).toBe('replace');
    expect(plan?.deletes).toEqual([S3]);
    expect(plan?.counts).toMatchObject({ unchanged: 1, updated: 1, removed: 1, keptOnDevice: 0 });
    expect(plan?.conflicts).toEqual([]);
  });

  test('DATA-F-002 a row the file names but that was skipped is never removed', () => {
    const device = { subjects: [subject(S1, 'DSA'), subject(S2, 'OS'), subject(S3, 'Networks')] };
    const file = rawFile('subjects', [
      { ...asFile('subjects', [subject(S1, 'x'.repeat(81))]).rows[0] },
      { ...asFile('subjects', [subject(S2, 'OS')]).rows[0], credits: 'three' },
    ]);

    const [plan] = planImport({
      files: [file],
      device,
      modes: { subjects: 'replace' },
      context,
    }).tables;

    expect(plan?.deletes).toEqual([S3]);
    expect(plan?.counts.skipped).toBe(2);
  });

  test('DATA-F-002 a child that points at a removed parent is skipped', () => {
    const device = { subjects: [subject(S1, 'DSA'), subject(S2, 'OS')] };
    const files = [
      asFile('subjects', [subject(S1, 'DSA')]),
      asFile('attendance_marks', [mark(S2, '2026-09-14')]),
    ];

    const plan = planImport({ files, device, modes: { subjects: 'replace' }, context });

    expect(plan.tables[1]?.skipped).toEqual([
      {
        file: 'attendance_marks.csv',
        row: 1,
        reason: { code: 'missing_parent', column: 'subject_id' },
      },
    ]);
  });
});

describe('DATA-F-002 rows skipped with reasons', () => {
  test('DATA-F-002 a cell of the wrong kind', () => {
    const file = rawFile('board_columns', [
      { id: S1, title: 'Done', position: '0', is_done: 'maybe', client_updated_at: T1 },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.skipped).toEqual([
      { file: 'board_columns.csv', row: 1, reason: { code: 'bad_value', column: 'is_done' } },
    ]);
    expect(plan.hasSkipped).toBe(true);
  });

  test('SEC-S-007 an unknown column is refused', () => {
    const file = rawFile('board_columns', [
      {
        id: S1,
        title: 'Done',
        position: '0',
        is_done: 'true',
        client_updated_at: T1,
        colour: 'red',
      },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.skipped[0]?.reason).toEqual({ code: 'bad_value', column: 'colour' });
  });

  test('DATA-F-002 a row that breaks a table rule, with or without a column', () => {
    const files = [
      asFile('subjects', [subject(S1, 'x'.repeat(81))]),
      rawFile('reminders', [
        {
          id: S2,
          title: '',
          due_on: '2026-09-20',
          remind_at: '',
          done_at: '',
          client_updated_at: T1,
        },
      ]),
    ];
    const plan = planImport({ files, device: {}, context });
    expect(plan.tables.map((table) => table.skipped[0]?.reason)).toEqual([
      { code: 'not_valid', column: 'name' },
      { code: 'not_valid', column: null },
    ]);
  });

  test('DATA-F-002 an ID that is not a UUID', () => {
    const file = rawFile('board_columns', [
      { id: 'row-1', title: 'Done', position: '0', is_done: 'true', client_updated_at: T1 },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.skipped[0]?.reason).toEqual({ code: 'bad_value', column: 'id' });
  });

  test('DATA-F-002 a short row reads its missing cells as empty', () => {
    const file = rawFile('board_columns', [
      { id: S1, title: 'Done', position: '0', is_done: 'true' },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.upserts[0]).toMatchObject({ id: S1, client_updated_at: null });
  });

  test('DATA-F-002 a row without an ID', () => {
    const file = rawFile('board_columns', [
      { id: '', title: 'Done', position: '0', is_done: 'true', client_updated_at: T1 },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.skipped[0]?.reason).toEqual({ code: 'not_valid', column: 'id' });
  });

  test('DATA-F-002 a natural-key row missing part of its key', () => {
    const file = rawFile('habit_checkins', [
      { id: S1, habit_id: S2, date: '', client_updated_at: T1 },
    ]);
    const plan = planImport({
      files: [file],
      device: { habits: [{ id: S2, deleted_at: null }] },
      context,
    });
    expect(plan.tables[0]?.skipped[0]?.reason).toEqual({ code: 'not_valid', column: 'date' });
  });

  test('DATA-F-002 a reference to a subject that will not exist', () => {
    const plan = planImport({
      files: [asFile('attendance_marks', [mark(S3, '2026-09-14')])],
      device: {},
      context,
    });
    expect(plan.tables[0]?.skipped[0]?.reason).toEqual({
      code: 'missing_parent',
      column: 'subject_id',
    });
  });

  test('DATA-F-002 an empty optional reference is fine', () => {
    const file = rawFile('focus_sessions', [
      {
        id: S1,
        date: '2026-09-15',
        started_at: T1,
        kind: 'focus',
        subject_id: '',
        planned_seconds: '1500',
        actual_seconds: '1500',
        completed: 'true',
        client_updated_at: T1,
      },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.counts.added).toBe(1);
  });

  test('DATA-F-002 a repeated row keeps the newer copy, across files too', () => {
    const files = [
      asFile('subjects', [subject(S1, 'Old', { client_updated_at: T1 })], 'subjects.csv'),
      asFile(
        'subjects',
        [
          subject(S1, 'New', { client_updated_at: T2 }),
          subject(S1, 'Older', { client_updated_at: T1 }),
        ],
        'copy/subjects.csv',
      ),
    ];
    const [plan] = planImport({ files, device: {}, context }).tables;
    expect(plan?.upserts.map((row) => row.name)).toEqual(['New']);
    expect(plan?.skipped).toEqual([
      { file: 'subjects.csv', row: 1, reason: { code: 'duplicate' } },
      { file: 'copy/subjects.csv', row: 2, reason: { code: 'duplicate' } },
    ]);
    expect(plan?.counts).toMatchObject({ inFile: 3, added: 1, skipped: 2 });
  });
});

describe('4.4.3 IDs on import', () => {
  test('4.4.3 natural-key IDs are recomputed for the signed-in person', () => {
    const foreign = mark(S1, '2026-09-14', { id: '0190f3a0-0000-7000-8000-0000000000ff' });
    const plan = planImport({
      files: [asFile('attendance_marks', [foreign])],
      device: { subjects: [subject(S1, 'DSA')] },
      context,
    });
    expect(plan.tables[0]?.upserts[0]?.id).toBe(fakeV5(`${USER}|${S1}|2026-09-14`));
  });

  test('4.4.3 user_preferences always takes the user ID', () => {
    const file = rawFile('user_preferences', [
      {
        id: S1,
        theme: 'dark',
        font: 'system',
        motion_mode: 'apple',
        notification_prefs: '{"reminders":true}',
        focus_settings: '',
        home_layout: '',
        client_updated_at: T1,
      },
    ]);
    const plan = planImport({ files: [file], device: {}, context });
    expect(plan.tables[0]?.upserts[0]).toMatchObject({
      id: USER,
      theme: 'dark',
      notification_prefs: { reminders: true },
    });
  });
});

describe('DATA-F-002 checking the chosen files', () => {
  test.each([
    ['subjects.csv', { kind: 'table', table: 'subjects' }],
    [
      'attendo-export-2026-09-15/Attendance_Marks.CSV',
      { kind: 'table', table: 'attendance_marks' },
    ],
    ['C:\\Downloads\\reminders.csv', { kind: 'table', table: 'reminders' }],
    ['profile.json', { kind: 'manifest' }],
    ['README.txt', { kind: 'readme' }],
  ])('DATA-F-002 %s is recognised', (path, expected) => {
    expect(classifyImportFile(path)).toEqual(expected);
  });

  test.each(['subjects (1).csv', 'notes.csv', 'subjects.xlsx', ''])(
    'DATA-851 %j is not part of an export',
    (path) => {
      expect(classifyImportFile(path)).toBeNull();
    },
  );

  test('DATA-853 at most 10 MB per file', () => {
    expect(IMPORT_LIMITS.maxFileBytes).toBe(10_485_760);
    expect(checkImportFileSize(10_485_760)).toBeNull();
    expect(checkImportFileSize(10_485_761)).toBe('DATA-853');
  });

  test('DATA-F-002 a header in any order, with a byte-order mark and padding, matches', () => {
    expect(
      matchesExportHeader('habit_checkins', [
        '\uFEFFdate ',
        ' id',
        'client_updated_at',
        'habit_id',
      ]),
    ).toBe(true);
  });

  test.each([
    ['a missing column', ['id', 'habit_id', 'client_updated_at']],
    ['an extra column', ['id', 'habit_id', 'date', 'client_updated_at', 'user_id']],
    ['a repeated column', ['id', 'habit_id', 'date', 'date']],
  ])('DATA-851 a header with %s does not match', (_reason, header) => {
    expect(matchesExportHeader('habit_checkins', header)).toBe(false);
  });

  test('DATA-F-002 profile.json of this format version is readable', () => {
    expect(isReadableManifest('{"format":"attendo-export","version":1,"profile":{}}')).toBe(true);
  });

  test.each([
    ['a newer version', '{"format":"attendo-export","version":2}'],
    ['version 0', '{"format":"attendo-export","version":0}'],
    ['a fractional version', '{"format":"attendo-export","version":1.5}'],
    ['a version as text', '{"format":"attendo-export","version":"1"}'],
    ['another format', '{"format":"other","version":1}'],
    ['no format', '{"version":1}'],
    ['a list', '[1]'],
    ['null', 'null'],
    ['broken JSON', '{"format":'],
  ])('DATA-851 profile.json with %s is refused', (_reason, text) => {
    expect(isReadableManifest(text)).toBe(false);
  });
});
