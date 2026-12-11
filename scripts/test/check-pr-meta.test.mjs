// Proves the PR checks (15.5 item 10): requirement IDs in the body, and a changeset or a reason for
// changes users see.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import {
  checkPrMeta,
  hasRequirementIds,
  isChangeset,
  isUserFacing,
  section,
  stripComments,
} from '../check-pr-meta.mjs';

const template = readFileSync(
  path.join(import.meta.dirname, '../../.github/pull_request_template.md'),
  'utf8',
);
/** @param {string} ids @param {string} [changeset] */
const body = (ids, changeset = 'No changeset: nothing user-facing.') =>
  `<!-- attribution -->\n## What and why\n\nText.\n\n## Requirement IDs\n\n${ids}\n\n## Changeset\n\n${changeset}\n\n## Review checklist (15.6)\n\n- [x] Requirements\n`;

describe('15.5 PR checks', () => {
  test('15.5 HTML comments are removed, closed or not', () => {
    assert.equal(stripComments('a<!-- x -->b<!-- y'), 'ab');
  });

  test('15.5 a section runs to the next "## " heading and ignores comments', () => {
    assert.equal(section(body('ATT-F-010'), 'Requirement IDs'), 'ATT-F-010');
    assert.equal(section('## Requirement IDs\r\nSEC-S-001\r\n', 'requirement ids'), 'SEC-S-001');
    assert.equal(section('## Other\n', 'Requirement IDs'), null);
  });

  test('15.5 requirement IDs, ADRs, spec sections and "None: reason" count', () => {
    for (const ok of [
      'ATT-F-010, SEC-S-028',
      'AUTH-F-002 (core rules)',
      'ADR-0023',
      '4.3 (the API routes)',
      'spec 5.10.2',
      'None: docs only.',
      'None implemented: this is the plan.',
      'None (docs only)',
    ])
      assert.ok(hasRequirementIds(ok), ok);
    for (const bad of ['', 'None', 'TBD', 'v1.2.3', 'see the plan', 'att-f-010', 'ATT-010'])
      assert.ok(!hasRequirementIds(bad), bad);
  });

  test('15.5 app code, strings, UI and domain rules are user-facing; tests and stories are not', () => {
    for (const file of [
      'apps/web/src/app/(public)/page.tsx',
      'apps/web/messages/en.json',
      'packages/ui/src/tokens.css',
      'packages/core/src/attendance/percent.ts',
    ])
      assert.ok(isUserFacing(file), file);
    for (const file of [
      'apps/web/src/lib/errors.test.ts',
      'apps/web/src/test/server-only.ts',
      'packages/ui/src/foundations/colour.stories.tsx',
      'packages/core/src/test-support/seed.ts',
      'apps/web/e2e/api.spec.ts',
      'docs/stages/STATUS.md',
      '.github/workflows/ci.yml',
    ])
      assert.ok(!isUserFacing(file), file);
  });

  test('15.5 a changeset is a .changeset markdown file other than the README', () => {
    assert.ok(isChangeset('.changeset/brave-owls-dance.md'));
    assert.ok(!isChangeset('.changeset/README.md'));
    assert.ok(!isChangeset('.changeset/config.json'));
    assert.ok(!isChangeset('docs/.changeset/x.md'));
  });

  test('15.5 the PR template as it comes fails: IDs are only a comment there', () => {
    const problems = checkPrMeta({ body: template, files: ['apps/web/src/app/page.tsx'] });
    assert.equal(problems.length, 2);
    assert.match(problems[0] ?? '', /Requirement IDs/);
    assert.match(problems[1] ?? '', /apps\/web\/src\/app\/page\.tsx/);
  });

  test('15.5 a body without the section fails', () => {
    assert.deepEqual(checkPrMeta({ body: 'Fixes things.', files: [] }), [
      'The body has no "## Requirement IDs" section.',
    ]);
  });

  test('15.5 user-facing changes pass with a changeset file or "No changeset: reason"', () => {
    const files = ['apps/web/messages/en.json'];
    assert.deepEqual(checkPrMeta({ body: body('SEC-S-025'), files }), []);
    assert.deepEqual(
      checkPrMeta({ body: body('SEC-S-025', ''), files: [...files, '.changeset/a.md'] }),
      [],
    );
    const problems = checkPrMeta({ body: body('SEC-S-025', 'No changeset'), files });
    assert.equal(problems.length, 1);
    assert.match(problems[0] ?? '', /add a changeset/);
  });

  test('15.5 changes nobody sees need no changeset', () => {
    assert.deepEqual(
      checkPrMeta({ body: body('14.1', ''), files: ['docs/x.md', 'packages/core/src/a.test.ts'] }),
      [],
    );
  });

  test('15.5 Dependabot needs no IDs, but a user-facing change still needs a changeset', () => {
    assert.deepEqual(
      checkPrMeta({ body: 'Bumps next.', files: ['pnpm-lock.yaml'], author: 'dependabot[bot]' }),
      [],
    );
    assert.equal(
      checkPrMeta({
        body: 'Bumps x.',
        files: ['packages/ui/src/a.ts'],
        author: 'dependabot[bot]',
      }).length,
      1,
    );
  });
});
