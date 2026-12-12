import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatProblem, parseCsv, readTable, SeedError, type Problem } from './csv.ts';

function fields(text: string): string[][] {
  return parseCsv('t.csv', text).map((record) => record.fields);
}

test('6.9 CSV reads plain and quoted fields, with commas and doubled quotes', () => {
  assert.deepEqual(fields('a,b,c\n1,"x, y","say ""hi"""\n'), [
    ['a', 'b', 'c'],
    ['1', 'x, y', 'say "hi"'],
  ]);
});

test('6.9 CSV keeps line breaks inside quotes and reports the line each record starts on', () => {
  const records = parseCsv('t.csv', 'a,b\n"one\ntwo",2\n3,4\n');
  assert.deepEqual(
    records.map((record) => [record.line, record.fields]),
    [
      [1, ['a', 'b']],
      [2, ['one\ntwo', '2']],
      [4, ['3', '4']],
    ],
  );
});

test('6.9 CSV accepts CRLF, a byte order mark, blank fields and no final line break', () => {
  assert.deepEqual(fields('﻿a,b\r\n1,\r\n,2'), [
    ['a', 'b'],
    ['1', ''],
    ['', '2'],
  ]);
  assert.deepEqual(fields('a\n""\n'), [['a'], ['']]);
  assert.deepEqual(fields(''), []);
});

test('6.9 CSV rejects a stray quote, text after a closing quote and an unclosed quote', () => {
  assert.throws(() => parseCsv('t.csv', 'a\nx"y\n'), /t\.csv:2: a quote inside an unquoted field/);
  assert.throws(() => parseCsv('t.csv', 'a\n"x"y\n'), /t\.csv:2: a closing quote must end/);
  assert.throws(() => parseCsv('t.csv', 'a\n"x\n'), /t\.csv:2: a quoted field is never closed/);
});

test('6.9 readTable checks the exact header and the width of every row', () => {
  const problems: Problem[] = [];
  const rows = readTable('t.csv', 'a,b\n1,2\n3\n4,5\n', ['a', 'b'], problems);
  assert.deepEqual(
    rows.map((row) => [row.line, row.values]),
    [
      [2, { a: '1', b: '2' }],
      [4, { a: '4', b: '5' }],
    ],
  );
  assert.deepEqual(problems.map(formatProblem), ['seed/t.csv:3: expected 2 fields, found 1']);

  const headerProblems: Problem[] = [];
  assert.deepEqual(readTable('t.csv', 'b,a\n1,2\n', ['a', 'b'], headerProblems), []);
  assert.match(formatProblem(headerProblems[0] as Problem), /t\.csv:1: the header must be "a,b"/);
  assert.deepEqual(readTable('t.csv', '', ['a'], headerProblems), []);
});

test('6.9 SeedError lists every problem with its file and line', () => {
  const error = new SeedError([
    { file: 'a.csv', line: 2, message: 'one' },
    { file: 'b.csv', line: 3, message: 'two' },
  ]);
  assert.equal(error.message, 'seed/a.csv:2: one\nseed/b.csv:3: two');
  assert.equal(error.name, 'SeedError');
});
