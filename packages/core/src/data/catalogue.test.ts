import { describe, expect, test } from 'vitest';
import {
  EXPORT_FORMAT,
  EXPORT_TABLES,
  NATURAL_KEYS,
  NATURAL_KEY_TABLES,
  PERSONAL_TABLES,
  exportFileNameOf,
} from './catalogue';

describe('DATA-F-001 the export format', () => {
  test('DATA-F-001 format name and version', () => {
    expect(EXPORT_FORMAT).toEqual({ name: 'attendo-export', version: 1 });
  });

  test('4.4.1 one file per synced personal table, in the order of 4.4.1', () => {
    expect(PERSONAL_TABLES).toEqual([
      'subjects',
      'attendance_marks',
      'timetable_slots',
      'personal_events',
      'assessments',
      'course_results',
      'focus_sessions',
      'habits',
      'habit_checkins',
      'board_columns',
      'board_cards',
      'reminders',
      'syllabus_progress',
      'user_preferences',
    ]);
    expect(Object.keys(EXPORT_TABLES)).toEqual([...PERSONAL_TABLES]);
    expect(exportFileNameOf('subjects')).toBe('subjects.csv');
  });

  test.each(PERSONAL_TABLES)(
    'DATA-F-001 %s starts with id, ends with client_updated_at, no duplicates',
    (table) => {
      const names = EXPORT_TABLES[table].map((column) => column.name);
      expect(names[0]).toBe('id');
      expect(names.at(-1)).toBe('client_updated_at');
      expect(new Set(names).size).toBe(names.length);
    },
  );

  test('DATA-F-001 server-managed columns are never exported', () => {
    for (const table of PERSONAL_TABLES) {
      const names = EXPORT_TABLES[table].map((column) => column.name);
      for (const hidden of ['user_id', 'updated_at', 'sync_seq', 'deleted_at']) {
        expect(names).not.toContain(hidden);
      }
    }
  });

  test('DATA-F-002 every reference points at a table that is written earlier', () => {
    for (const [index, table] of PERSONAL_TABLES.entries()) {
      for (const column of EXPORT_TABLES[table]) {
        if (column.references !== undefined) {
          expect(PERSONAL_TABLES.indexOf(column.references)).toBeLessThan(index);
        }
      }
    }
  });

  test('4.4.3 natural-key tables and their key parts', () => {
    expect(NATURAL_KEY_TABLES).toEqual([
      'attendance_marks',
      'habit_checkins',
      'syllabus_progress',
      'user_preferences',
    ]);
    expect(NATURAL_KEYS).toEqual({
      attendance_marks: ['user_id', 'subject_id', 'date'],
      habit_checkins: ['habit_id', 'date'],
      syllabus_progress: ['user_id', 'course_unit_id'],
    });
  });

  test('4.4.3 every natural key part is an exported column or the user', () => {
    for (const [table, parts] of Object.entries(NATURAL_KEYS)) {
      const names = EXPORT_TABLES[table as keyof typeof NATURAL_KEYS].map((column) => column.name);
      for (const part of parts) {
        expect(part === 'user_id' || names.includes(part)).toBe(true);
      }
    }
  });
});
