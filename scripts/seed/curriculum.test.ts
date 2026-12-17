import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitOutcomes, splitTopics } from './curriculum.ts';

test('20.3 topics: the spec vector', () => {
  assert.deepEqual(splitTopics('Lists, tuples (immutable, ordered), and dictionaries.'), [
    'Lists',
    'Tuples (immutable, ordered)',
    'Dictionaries',
  ]);
});

test('20.3 topics: commas inside nested round and square brackets stay in one topic', () => {
  assert.deepEqual(splitTopics('graphs (BFS, DFS (recursive, iterative)), arrays [1, 2], heaps'), [
    'Graphs (BFS, DFS (recursive, iterative))',
    'Arrays [1, 2]',
    'Heaps',
  ]);
  assert.deepEqual(splitTopics('a (b, [c, d]), e'), ['A (b, [c, d])', 'E']);
});

test('20.3 topics: a stray closing bracket does not stop later splits', () => {
  assert.deepEqual(splitTopics('a), b, c'), ['A)', 'B', 'C']);
});

test('20.3 topics: leading "and " or "along with " goes, in any case', () => {
  assert.deepEqual(splitTopics('Sorting, AND searching, Along with hashing, andromeda'), [
    'Sorting',
    'Searching',
    'Hashing',
    'Andromeda',
  ]);
});

test('20.3 topics: list dashes go, alone or mixed with joiners, but not a dash that starts a word', () => {
  assert.deepEqual(
    splitTopics('Purposive Listening, - Familiarizing to different accents, \u2013 tones, -3 dB gain, -'),
    ['Purposive Listening', 'Familiarizing to different accents', 'Tones', '-3 dB gain'],
  );
  assert.deepEqual(splitTopics('and - Binary trees, - and graphs, - - heaps'), [
    'Binary trees',
    'Graphs',
    'Heaps',
  ]);
});

test('20.3 topics: trims, drops empty parts and removes one trailing full stop', () => {
  assert.deepEqual(splitTopics('  first ,, second.  , , third.. '), ['First', 'Second', 'Third.']);
  assert.deepEqual(splitTopics(' , . ,'), []);
});

test('20.3 topics: lab experiments keep their " / " and stay one chip each', () => {
  assert.deepEqual(
    splitTopics('Develop an application that uses GUI components / Font and Colors, Write a calculator'),
    ['Develop an application that uses GUI components / Font and Colors', 'Write a calculator'],
  );
});

test('20.3 outcomes: split on semicolons, trim, remove trailing full stops, capitalise', () => {
  assert.deepEqual(
    splitOutcomes('to write pseudo code; To develop programs, with loops... ;; build modules.'),
    ['To write pseudo code', 'To develop programs, with loops', 'Build modules'],
  );
  assert.deepEqual(splitOutcomes(''), []);
});
