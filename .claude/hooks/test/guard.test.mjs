// Proves every block and allow case of the PreToolUse guard (Stage 0 TG3).
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { checkShell, decide } from '../guard.mjs';

const guard = path.resolve(import.meta.dirname, '..', 'guard.mjs');
const spec = '/repo/docs/ATTENDO_WEB_SPEC.md';
const csv = 'D:\\attendo-web\\seed\\nitt_mca_curriculum.csv';

/** @param {string} tool @param {Record<string, unknown>} toolInput */
const run = (tool, toolInput) => decide({ tool_name: tool, tool_input: toolInput });

describe('15.9 Read of the spec or the curriculum needs offset and limit', () => {
  test('15.9 a whole Read of the spec is blocked with what to do instead', () => {
    assert.match(run('Read', { file_path: spec }) ?? '', /grep -n '\^#'/);
  });
  test('15.9 a Read of the spec with only a limit is blocked', () => {
    assert.ok(run('Read', { file_path: spec, limit: 40 }));
  });
  test('15.9 a whole Read of the curriculum (Windows path) is blocked', () => {
    assert.match(run('Read', { file_path: csv }) ?? '', /course code/);
  });
  test('15.9 a Read with offset and limit is allowed', () => {
    assert.equal(run('Read', { file_path: spec, offset: 76, limit: 22 }), null);
    assert.equal(run('Read', { file_path: csv, offset: 1, limit: 10 }), null);
  });
  test('15.9 a whole Read of any other file is allowed', () => {
    assert.equal(run('Read', { file_path: '/repo/docs/stages/STATUS.md' }), null);
  });
});

describe('15.9 shell commands that print the spec or the curriculum whole', () => {
  const blocked = [
    'cat docs/ATTENDO_WEB_SPEC.md',
    'cd docs && cat ATTENDO_WEB_SPEC.md',
    'cat docs/ATTENDO_WEB_SPEC.md && echo done',
    'cat docs/ATTENDO_WEB_SPEC.md 2>/dev/null',
    'cat < docs/ATTENDO_WEB_SPEC.md',
    'less seed/nitt_mca_curriculum.csv',
    'cat docs/ATTENDO_WEB_SPEC.md | sort',
    "grep '' docs/ATTENDO_WEB_SPEC.md",
    "grep -v '^$' seed/nitt_mca_curriculum.csv",
    'sed -n p docs/ATTENDO_WEB_SPEC.md',
    "sed 's/a/b/' docs/ATTENDO_WEB_SPEC.md",
    "awk '{print}' docs/ATTENDO_WEB_SPEC.md",
    'head -n 5000 docs/ATTENDO_WEB_SPEC.md',
    'tail -n +1 docs/ATTENDO_WEB_SPEC.md',
    'git show origin/main:docs/ATTENDO_WEB_SPEC.md',
    'Get-Content docs\\ATTENDO_WEB_SPEC.md',
    'timeout 5 cat seed/nitt_mca_curriculum.csv',
  ];
  for (const command of blocked) {
    test(`15.9 blocks: ${command}`, () => {
      assert.match(checkShell(command) ?? '', /prints .* whole/);
    });
  }

  const allowed = [
    "grep -n '^#' docs/ATTENDO_WEB_SPEC.md",
    "grep -n '^CA711' seed/nitt_mca_curriculum.csv",
    "rg -n 'CA711' seed/nitt_mca_curriculum.csv",
    "grep -c '' docs/ATTENDO_WEB_SPEC.md",
    "sed -n '76,98p' docs/ATTENDO_WEB_SPEC.md",
    'sed 10q docs/ATTENDO_WEB_SPEC.md',
    "awk 'NR>=10 && NR<=20' docs/ATTENDO_WEB_SPEC.md",
    'awk -F, \'$1=="CA711"\' seed/nitt_mca_curriculum.csv',
    'head -n 100 docs/ATTENDO_WEB_SPEC.md',
    'wc -l docs/ATTENDO_WEB_SPEC.md',
    'cat docs/ATTENDO_WEB_SPEC.md | head -50',
    'cat docs/ATTENDO_WEB_SPEC.md | sort | head',
    'cat docs/ATTENDO_WEB_SPEC.md|wc -l',
    'cat docs/ATTENDO_WEB_SPEC.md > /tmp/spec.md',
    'cp docs/ATTENDO_WEB_SPEC.md /tmp/spec.md',
    'git diff -- docs/ATTENDO_WEB_SPEC.md',
    'Get-Content docs\\ATTENDO_WEB_SPEC.md -TotalCount 40',
    'Get-Content docs\\ATTENDO_WEB_SPEC.md | Select-Object -First 20',
    'cat docs/stages/STATUS.md',
    'pnpm test 2>&1 | tail -5',
  ];
  for (const command of allowed) {
    test(`15.9 allows: ${command}`, () => {
      assert.equal(checkShell(command), null);
    });
  }

  test('15.9 the PowerShell tool is checked too', () => {
    assert.ok(run('PowerShell', { command: 'gc seed\\nitt_mca_curriculum.csv' }));
  });
});

describe('0.4.1 .env files other than .env.example are never written', () => {
  for (const tool of ['Edit', 'Write', 'MultiEdit']) {
    test(`0.4.1 ${tool} of .env.local is blocked`, () => {
      assert.match(run(tool, { file_path: '/repo/apps/web/.env.local' }) ?? '', /rule 0\.4\.1/);
    });
  }
  test('0.4.1 Write of .env (Windows path) is blocked', () => {
    assert.ok(run('Write', { file_path: 'D:\\attendo-web\\.env' }));
  });
  test('0.4.1 shell writes to .env files are blocked', () => {
    assert.ok(checkShell('echo SECRET=1 >> .env.local'));
    assert.ok(checkShell("printf 'x' | tee apps/web/.env"));
    assert.ok(checkShell('Set-Content -Path .env.production -Value x'));
  });
  test('0.4.1 .env.example may be edited and written', () => {
    assert.equal(run('Edit', { file_path: '/repo/.env.example' }), null);
    assert.equal(checkShell('echo NEXT_PUBLIC_X= >> .env.example'), null);
  });
  test('0.4.1 files that only start with .env are not .env files', () => {
    assert.equal(run('Write', { file_path: '/repo/src/.environment.ts' }), null);
  });
});

describe('0.4.6 a migration already on origin/main is never edited', () => {
  /** @type {string} */
  let repo;
  const git = (/** @type {string[]} */ ...args) =>
    execFileSync('git', args, { cwd: repo, stdio: 'ignore' });

  before(() => {
    repo = mkdtempSync(path.join(os.tmpdir(), 'attendo-guard-'));
    mkdirSync(path.join(repo, 'supabase', 'migrations'), { recursive: true });
    writeFileSync(
      path.join(repo, 'supabase', 'migrations', '20261201000000_base.sql'),
      'select 1;\n',
    );
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'base');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  });
  after(() => rmSync(repo, { recursive: true, force: true }));

  test('0.4.6 Edit of a migration on origin/main is blocked', () => {
    const file = path.join(repo, 'supabase', 'migrations', '20261201000000_base.sql');
    assert.match(run('Edit', { file_path: file }) ?? '', /supabase migration new/);
  });
  test('0.4.6 Write of a new migration is allowed', () => {
    const file = path.join(repo, 'supabase', 'migrations', '20261202000000_next.sql');
    assert.equal(run('Write', { file_path: file }), null);
  });
  test('0.4.6 Edit of another file in that repository is allowed', () => {
    assert.equal(run('Edit', { file_path: path.join(repo, 'supabase', 'config.toml') }), null);
  });
});

describe('the hook process', () => {
  /** @param {unknown} input */
  const hook = (input) =>
    spawnSync(process.execPath, [guard], { input: JSON.stringify(input), encoding: 'utf8' });

  test('15.9 a block exits 2 with the reason on stderr (live demo: whole-spec Read)', () => {
    const result = hook({ tool_name: 'Read', tool_input: { file_path: spec } });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /never read whole/);
  });
  test('15.9 an allowed call exits 0 and prints nothing', () => {
    const result = hook({ tool_name: 'Bash', tool_input: { command: 'pnpm lint' } });
    assert.equal(result.status, 0);
    assert.equal(result.stderr + result.stdout, '');
  });
  test('15.9 bad input fails open with exit 1, so a broken guard never stops work', () => {
    const result = spawnSync(process.execPath, [guard], { input: 'not json', encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /guard hook error/);
  });
});
