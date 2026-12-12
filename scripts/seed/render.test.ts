import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildSeedFiles, findDrift, writeSeedFiles } from './files.ts';
import { GENERATED_MARK } from './render.ts';

const files = buildSeedFiles();

test('6.9 one SQL file per CSV, numbered in foreign-key order', () => {
  assert.deepEqual(
    files.map((file) => file.name),
    [
      '00_institution_nitt.sql',
      '01_nitt_grading_scheme.sql',
      '02_nitt_mca_terms.sql',
      '03_nitt_mca_courses.sql',
      '04_nitt_mca_elective_slots.sql',
      '05_nitt_mca_curriculum.sql',
      '06_nitt_academic_calendar_2026_july.sql',
      '07_nitt_academic_calendar_2027_jan.sql',
    ],
  );
});

test('6.9 every file is generated, idempotent and free of transaction control', () => {
  for (const file of files) {
    const source = file.name.replace(/^\d\d_/, '').replace(/\.sql$/, '.csv');
    assert.ok(file.sql.startsWith(`${GENERATED_MARK} from seed/${source}`), file.name);
    assert.ok(file.sql.endsWith(';\n') && !file.sql.endsWith('\n\n'), file.name);
    assert.ok(!file.sql.includes('\r'), file.name);
    assert.doesNotMatch(file.sql, /^\s*(begin|commit|rollback)\b/im, file.name);
    const inserts = file.sql.match(/^insert into public\.\w+ /gm) ?? [];
    const upserts = file.sql.match(/^on conflict \(id\) do update set$/gm) ?? [];
    assert.ok(inserts.length > 0, file.name);
    assert.equal(upserts.length, inserts.length, file.name);
  }
});

test('6.9 the institution file leaves grading_scheme_id to the grading file', () => {
  const [institution, grading] = files;
  assert.doesNotMatch(institution?.sql ?? '', /grading_scheme_id/);
  assert.match(
    grading?.sql ?? '',
    /^update public\.institutions set grading_scheme_id = '[0-9a-f-]{36}'\nwhere id = '[0-9a-f-]{36}';$/m,
  );
  assert.match(institution?.sql ?? '', /array\[6, 7\]::smallint\[\], 75, 'active'\)/);
  assert.match(institution?.sql ?? '', /'MCA', 'Master of Computer Applications', 6, 'MCA 2026-29'\)/);
});

test('6.9 literals: apostrophes doubled, blanks as null, arrays typed', () => {
  const courses = files[3]?.sql ?? '';
  assert.match(courses, /'CA725', 'Software Engineering', 'SE', 'theory', 3, null, 4, null\)/);
  assert.match(courses, /'CA7A1', 'Data Science', 'Data Sci', 'elective', null, 45, 3, 'A'\)/);
  const curriculum = files[5]?.sql ?? '';
  assert.match(curriculum, /'Chomsky''s Normal form'/);
  assert.match(curriculum, /::text\[\], 1\),/);
  const january = files[7]?.sql ?? '';
  assert.match(january, /array\[4, 6\]::smallint\[\], '2027-06-15', '2027-06-15', 'deadline'/);
});

test('6.9 rendering is deterministic', () => {
  assert.deepEqual(buildSeedFiles(), files);
});

test('6.9 committed seed SQL matches the CSVs', () => {
  assert.deepEqual(findDrift(files), { stale: [], extra: [], unmarked: [] });
});

test('6.9 writing reports stale files, removes old generated files, keeps other files and flags hand-written SQL', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'attendo-seed-'));
  try {
    assert.deepEqual(writeSeedFiles(files, dir).stale.length, files.length);
    assert.deepEqual(findDrift(files, dir), { stale: [], extra: [], unmarked: [] });
    assert.deepEqual(writeSeedFiles(files, dir), { stale: [], extra: [], unmarked: [] });

    writeFileSync(path.join(dir, files[2]?.name ?? ''), 'changed');
    writeFileSync(path.join(dir, '99_old.sql'), `${GENERATED_MARK} from seed/old.csv\n`);
    writeFileSync(path.join(dir, 'hand_written.sql'), 'select 1;\n');
    writeFileSync(path.join(dir, 'notes.txt'), 'not sql');
    assert.deepEqual(findDrift(files, dir), {
      stale: ['02_nitt_mca_terms.sql'],
      extra: ['99_old.sql'],
      unmarked: ['hand_written.sql'],
    });

    writeSeedFiles(files, dir);
    assert.equal(readFileSync(path.join(dir, '02_nitt_mca_terms.sql'), 'utf8'), files[2]?.sql);
    assert.deepEqual(readdirSync(dir).sort(), [
      ...files.map((file) => file.name),
      'hand_written.sql',
      'notes.txt',
    ]);
    assert.deepEqual(findDrift(files, path.join(dir, 'missing')).stale.length, files.length);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
