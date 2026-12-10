// Tests for the /status progress script (Stage 0 plan, TG4). Run: node --test .claude/skills/status/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { bar, isComplete, parseStatus, renderStatus } from './progress.mjs';

const script = fileURLToPath(new URL('progress.mjs', import.meta.url));
const realStatus = fileURLToPath(new URL('../../../docs/stages/STATUS.md', import.meta.url));

const sample = `# Status

Last updated: 3 Dec 2026

## Stages

| Stage | Name | State |
|---|---|---|
| 0 | Foundations | Accepted 1 Dec 2026 |
| 1 | Identity, onboarding, college pack, public landing | In progress: TG2 next |
| 2 | Attendance core | Not started |

## Stage 1 task groups

- [x] TG1 \`docs/stage1-plan\`: save the plan
- [X] TG2 \`feat/stage1-auth\`: sign-in
- [ ] TG3 \`feat/stage1-pack\`: college pack
- [ ] TG10 \`feat/stage1-landing\`: public landing

## Next action

Start TG3 (college pack).
Waiting on the Owner: nothing.

## Owner steps coming up

- TG3: turn on Google sign-in.

## Open issues

- None.
`;

test('15.9 /status: bar() fills in proportion, never empty once started, never full before done', () => {
  assert.equal(bar(0, 4, 8), '░░░░░░░░');
  assert.equal(bar(2, 4, 8), '████░░░░');
  assert.equal(bar(4, 4, 8), '████████');
  assert.equal(bar(1, 100, 8), '█░░░░░░░');
  assert.equal(bar(99, 100, 8), '███████░');
  assert.equal(bar(0, 0, 8), '░░░░░░░░');
});

test('15.9 /status: parses the stages table, the task groups, the next action and the counts', () => {
  const status = parseStatus(sample.replace(/\n/g, '\r\n'));
  assert.equal(status.lastUpdated, '3 Dec 2026');
  assert.deepEqual(
    status.stages.map((stage) => [stage.number, stage.name, stage.state]),
    [
      [0, 'Foundations', 'Accepted 1 Dec 2026'],
      [1, 'Identity, onboarding, college pack, public landing', 'In progress: TG2 next'],
      [2, 'Attendance core', 'Not started'],
    ],
  );
  assert.deepEqual(status.taskGroups.get(1), [
    { done: true, id: 'TG1', title: 'save the plan' },
    { done: true, id: 'TG2', title: 'sign-in' },
    { done: false, id: 'TG3', title: 'college pack' },
    { done: false, id: 'TG10', title: 'public landing' },
  ]);
  assert.equal(status.nextAction, 'Start TG3 (college pack). Waiting on the Owner: nothing.');
  assert.equal(status.ownerSteps, 1);
  assert.equal(status.openIssues, 0);
});

test('15.9 /status: only an accepted (or done) stage counts as complete', () => {
  assert.equal(isComplete({ number: 0, name: 'x', state: 'Accepted 1 Dec 2026' }), true);
  assert.equal(isComplete({ number: 0, name: 'x', state: 'Done' }), true);
  assert.equal(isComplete({ number: 0, name: 'x', state: 'In progress: plan approved' }), false);
  assert.equal(isComplete({ number: 0, name: 'x', state: 'Not started' }), false);
});

test('15.9 /status: renders a bar per stage, the current stage task groups and the next action', () => {
  const expected = [
    'Attendo Web status (STATUS.md, last updated 3 Dec 2026)',
    '',
    'Stages accepted                     █████░░░░░░░░░░░ 1/3',
    '',
    'Stage  0  Foundations               ████████████████ 100%  Accepted 1 Dec 2026',
    'Stage  1  Identity, onboarding, c…  ████████░░░░░░░░  50%  In progress: TG2 next',
    'Stage  2  Attendance core           ░░░░░░░░░░░░░░░░   0%  Not started',
    '',
    'Stage 1 task groups                 ████████░░░░░░░░ 2/4 done',
    '  [x] TG1   save the plan',
    '  [x] TG2   sign-in',
    '  [ ] TG3   college pack  <- next',
    '  [ ] TG10  public landing',
    '',
    'Next action',
    '  Start TG3 (college pack). Waiting on the Owner: nothing.',
    '',
    'Owner steps coming up: 1. Open issues: 0. Details in docs/stages/STATUS.md.',
  ].join('\n');
  assert.equal(renderStatus(parseStatus(sample)), expected);
});

test('15.9 /status: wraps a long next action at 100 columns', () => {
  const long = sample.replace('Start TG3 (college pack).', 'word '.repeat(40).trim());
  const lines = renderStatus(parseStatus(long)).split('\n');
  const start = lines.indexOf('Next action') + 1;
  assert.ok(lines[start + 1]?.startsWith('  word'));
  for (const line of lines.slice(start, start + 3)) assert.ok(line.length <= 100, line);
});

test('15.9 /status: fails with a clear reason when a section the bars need is missing', () => {
  assert.throws(() => parseStatus('# Status\n\n## Next action\n\nGo.\n'), /"## Stages" table/);
  assert.throws(
    () => parseStatus(sample.replace(/## Next action[\s\S]*?## Owner/, '## Owner')),
    /"## Next action"/,
  );
});

test('15.9 /status: the real STATUS.md keeps the format the handoff skill must preserve', () => {
  const status = parseStatus(readFileSync(realStatus, 'utf8'));
  assert.deepEqual(
    status.stages.map((stage) => stage.number),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  assert.ok(status.taskGroups.size > 0, 'at least one "## Stage N task groups" checklist');
  assert.notEqual(status.lastUpdated, 'unknown');
});

test('15.9 /status: the command prints the bars, and exits 1 with a reason on a broken file', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'attendo-status-'));
  const good = path.join(dir, 'STATUS.md');
  const bad = path.join(dir, 'BROKEN.md');
  writeFileSync(good, sample);
  writeFileSync(bad, '# Status\n');

  const ok = spawnSync(process.execPath, [script, good], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, `${renderStatus(parseStatus(sample))}\n`);

  const broken = spawnSync(process.execPath, [script, bad], { encoding: 'utf8' });
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /^status: STATUS\.md has no "## Stages" table/);

  const real = spawnSync(process.execPath, [script], { encoding: 'utf8', cwd: dir });
  assert.equal(real.status, 0, real.stderr);
  assert.match(real.stdout, /^Attendo Web status/);
});
