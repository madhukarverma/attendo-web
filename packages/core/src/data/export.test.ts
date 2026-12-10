import { describe, expect, test } from 'vitest';
import { EXPORT_PROFILE_FIELDS, buildExportManifest, exportTable, exportZipName } from './export';

const S1 = '0190f3a0-0000-7000-8000-000000000001';
const S2 = '0190f3a0-0000-7000-8000-000000000002';
const S3 = '0190f3a0-0000-7000-8000-000000000003';

function subject(
  id: string,
  name: string,
  deletedAt: string | null = null,
): Record<string, unknown> {
  return {
    id,
    user_id: 'someone',
    term_id: null,
    course_id: null,
    name,
    code: 'CA711',
    type: 'theory',
    target_percent: 75,
    lecture_hours: 40,
    credits: 3,
    color_index: 2,
    archived_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
    updated_at: '2026-09-15T03:30:01.000Z',
    sync_seq: 42,
    deleted_at: deletedAt,
  };
}

describe('DATA-F-001 exporting a table', () => {
  test('DATA-F-001 the header is the documented columns', () => {
    expect(exportTable('subjects', [])).toEqual([
      [
        'id',
        'term_id',
        'course_id',
        'name',
        'code',
        'type',
        'target_percent',
        'lecture_hours',
        'credits',
        'color_index',
        'archived_at',
        'client_updated_at',
      ],
    ]);
  });

  test('DATA-F-001 live rows only, ordered by ID, server columns left out', () => {
    const cells = exportTable('subjects', [
      subject(S3, 'Networks'),
      subject(S1, 'DSA'),
      subject(S2, 'Removed', '2026-09-16T00:00:00.000Z'),
    ]);
    expect(cells.slice(1).map((row) => row[0])).toEqual([S1, S3]);
    expect(cells[1]).toEqual([
      S1,
      '',
      '',
      'DSA',
      'CA711',
      'theory',
      '75',
      '40',
      '3',
      '2',
      '',
      '2026-09-15T03:30:00.000Z',
    ]);
  });

  test('SEC-S-016 text that a spreadsheet would run is guarded', () => {
    const cells = exportTable('subjects', [subject(S1, '=HYPERLINK("http://x.example","DSA")')]);
    expect(cells[1]?.[3]).toBe('\'=HYPERLINK("http://x.example","DSA")');
  });

  test('DATA-F-001 lists and JSON are written as JSON', () => {
    const habits = exportTable('habits', [
      {
        id: S1,
        title: 'Revise',
        weekdays: [1, 3, 5],
        position: 0,
        archived_at: null,
        client_updated_at: '2026-09-15T03:30:00.000Z',
      },
    ]);
    expect(habits[1]).toEqual([S1, 'Revise', '[1,3,5]', '0', '', '2026-09-15T03:30:00.000Z']);
  });
});

describe('DATA-F-001 profile.json', () => {
  test('DATA-F-001 format, version, time, counts per table and the listed profile fields', () => {
    const manifest = buildExportManifest({
      exportedAt: new Date('2026-09-15T03:30:00Z'),
      appVersion: '0.8.0',
      profile: { id: S1, display_name: 'Ananya', email: 'a@example.com', secret_column: 'x' },
      rowCounts: { subjects: 7, attendance_marks: 120 },
    });
    expect(manifest.format).toBe('attendo-export');
    expect(manifest.version).toBe(1);
    expect(manifest.exported_at).toBe('2026-09-15T03:30:00.000Z');
    expect(manifest.app_version).toBe('0.8.0');
    expect(manifest.tables.subjects).toBe(7);
    expect(manifest.tables.attendance_marks).toBe(120);
    expect(manifest.tables.reminders).toBe(0);
    expect(Object.keys(manifest.tables)).toHaveLength(14);
    expect(Object.keys(manifest.profile)).toEqual([...EXPORT_PROFILE_FIELDS]);
    expect(manifest.profile.display_name).toBe('Ananya');
    expect(manifest.profile.friend_code).toBeNull();
    expect(manifest.profile).not.toHaveProperty('secret_column');
  });
});

describe('DATA-F-001 the zip name', () => {
  test('DATA-F-001 dated in the institution time zone', () => {
    expect(exportZipName(new Date('2026-09-14T19:00:00Z'), 'Asia/Kolkata')).toBe(
      'attendo-export-2026-09-15.zip',
    );
  });
});
