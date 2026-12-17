// Proves the Release workflow's checks and its wait (spec 15.7, Stage 1 TG15).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  BACKUP_WORKFLOW,
  CI_JOBS,
  backupProblem,
  changelogSection,
  ciProblems,
  pendingChangesets,
  runBackup,
  waitForRelease,
} from '../release.mjs';

/** @param {string} name @param {string} conclusion @param {string} startedAt */
const run = (name, conclusion, startedAt = '2027-01-01T10:00:00Z') => ({
  name,
  status: 'completed',
  conclusion,
  started_at: startedAt,
});

describe('15.7 main is green', () => {
  test('15.7 every CI job passed', () => {
    assert.deepEqual(ciProblems(CI_JOBS.map((name) => run(name, 'success'))), []);
  });

  test('15.7 a missing, running or failed job stops the release', () => {
    const runs = [
      run('ci', 'success'),
      { name: 'security', status: 'in_progress', conclusion: null, started_at: null },
      run('db', 'failure'),
    ];
    assert.deepEqual(ciProblems(runs), [
      'security: still in_progress',
      'db: failure',
      'web (build and smoke): no run for this commit',
    ]);
  });

  test("15.7 a job's newest run counts, so a passed re-run clears an earlier failure", () => {
    const runs = [
      ...CI_JOBS.map((name) => run(name, 'success')),
      run('db', 'failure', '2027-01-01T09:00:00Z'),
    ];
    assert.deepEqual(ciProblems(runs), []);
    assert.deepEqual(ciProblems([...runs, run('ci', 'cancelled', '2027-01-01T11:00:00Z')]), [
      'ci: cancelled',
    ]);
  });
});

describe('15.7 the version to release', () => {
  test('15.7 any changeset left in .changeset holds the release back; the README does not', () => {
    assert.deepEqual(pendingChangesets(['README.md', 'config.json']), []);
    assert.deepEqual(pendingChangesets(['README.md', 'config.json', 'legal-pages.md']), [
      'legal-pages.md',
    ]);
  });

  test("15.7 the release notes are the version's part of the changelog", () => {
    const changelog = [
      '# @attendo/web',
      '',
      '## 0.2.0',
      '',
      '### Minor Changes',
      '',
      '- abc1234: Attendance.',
      '',
      '## 0.1.0',
      '',
      '### Minor Changes',
      '',
      '- def5678: Sign-up and onboarding.',
      '',
    ].join('\n');
    assert.equal(
      changelogSection(changelog, '0.2.0'),
      '### Minor Changes\n\n- abc1234: Attendance.',
    );
    assert.equal(
      changelogSection(changelog, '0.1.0'),
      '### Minor Changes\n\n- def5678: Sign-up and onboarding.',
    );
    assert.equal(changelogSection(changelog, '0.3.0'), null);
  });
});

describe('16.4 the backup before production is migrated', () => {
  const repo = 'owner/attendo-backups';
  const api = `https://api.github.com/repos/${repo}/actions`;
  const runUrl = 'https://github.com/owner/attendo-backups/actions/runs/42';

  /**
   * GitHub answers the dispatch with `dispatch`, then each look at run 42 in turn from `runs`
   * (the last one repeats); time moves on with sleep.
   * @param {Response} dispatch
   * @param {Response[]} runs
   */
  function fakeGithub(dispatch, runs) {
    let time = 0;
    /** @type {{ url: string, init: RequestInit | undefined }[]} */
    const requests = [];
    let looks = 0;
    return {
      requests,
      options: {
        /** @param {string} url @param {RequestInit} [init] */
        fetchImpl: async (url, init) => {
          requests.push({ url, init });
          if (url === `${api}/workflows/${BACKUP_WORKFLOW}/dispatches`) return dispatch;
          assert.equal(url, `${api}/runs/42`);
          const answer = runs[Math.min(looks, runs.length - 1)];
          looks += 1;
          return answer.clone();
        },
        /** @param {number} ms */
        sleep: async (ms) => {
          time += ms;
        },
        now: () => time,
        everyMs: 15_000,
        timeoutMs: 60_000,
      },
    };
  }

  const dispatched = () =>
    Response.json({ workflow_run_id: 42, run_url: `${api}/runs/42`, html_url: runUrl });
  /** @param {string} status @param {string | null} conclusion */
  const backupRun = (status, conclusion = null) => Response.json({ status, conclusion });

  test("16.4 it runs attendo-backups' production backup and waits for the run to pass", async () => {
    const github = fakeGithub(dispatched(), [
      new Response('Not Found', { status: 404 }),
      backupRun('queued'),
      backupRun('in_progress'),
      backupRun('completed', 'success'),
    ]);
    const result = await runBackup(repo, 'token-1', github.options);
    assert.deepEqual(result, { ok: true, detail: `${runUrl}: success` });
    const [request] = github.requests;
    assert.equal(request?.init?.method, 'POST');
    assert.deepEqual(JSON.parse(String(request?.init?.body)), {
      ref: 'main',
      inputs: { environment: 'production' },
      return_run_details: true,
    });
    assert.deepEqual(request?.init?.headers, {
      authorization: 'Bearer token-1',
      accept: 'application/vnd.github+json',
    });
    assert.equal(github.requests.length, 5);
  });

  test('16.4 a refused, failed or unfinished backup stops the release', async () => {
    const refused = fakeGithub(new Response('Forbidden', { status: 403 }), []);
    assert.deepEqual(await runBackup(repo, 'token-1', refused.options), {
      ok: false,
      detail: 'GitHub answered 403 to the backup request',
    });
    const failed = fakeGithub(dispatched(), [backupRun('completed', 'failure')]);
    assert.deepEqual(await runBackup(repo, 'token-1', failed.options), {
      ok: false,
      detail: `${runUrl}: failure`,
    });
    const stuck = fakeGithub(dispatched(), [backupRun('in_progress')]);
    assert.deepEqual(await runBackup(repo, 'token-1', stuck.options), {
      ok: false,
      detail: `${runUrl}: not finished in time`,
    });
  });

  test("16.4 the dry run finds a missing token or a backup workflow it can't run", async () => {
    /** @param {Response} answer */
    const answering = (answer) => async () => answer.clone();
    assert.equal(
      await backupProblem(repo, undefined, answering(Response.json({ state: 'active' }))),
      'BACKUPS_DISPATCH_TOKEN is missing from the production environment',
    );
    assert.equal(
      await backupProblem(repo, 'token-1', answering(new Response('', { status: 404 }))),
      `GitHub answered 404 for ${repo}'s backup.yml`,
    );
    assert.equal(
      await backupProblem(
        repo,
        'token-1',
        answering(Response.json({ state: 'disabled_manually' })),
      ),
      `${repo}'s backup.yml is disabled_manually`,
    );
    assert.equal(
      await backupProblem(repo, 'token-1', answering(Response.json({ state: 'active' }))),
      null,
    );
  });
});

describe('15.7 the wait for the deployment', () => {
  /**
   * /api/health answers in turn from `answers` (the last one repeats); time moves on with sleep.
   * @param {({ version: string, db: string } | Error)[]} answers
   */
  function fakeApp(answers) {
    let time = 0;
    let calls = 0;
    return {
      calls: () => calls,
      options: {
        /** @param {string} url */
        fetchImpl: async (url) => {
          assert.equal(url, 'https://app.example/api/health');
          const answer = answers[Math.min(calls, answers.length - 1)];
          calls += 1;
          if (answer instanceof Error) throw answer;
          return Response.json(answer, { status: answer.db === 'ok' ? 200 : 503 });
        },
        /** @param {number} ms */
        sleep: async (ms) => {
          time += ms;
        },
        now: () => time,
        everyMs: 10_000,
        timeoutMs: 60_000,
      },
    };
  }

  test('15.7 it waits until the app reports the release with its database up', async () => {
    const app = fakeApp([
      new Error('fetch failed'),
      { version: '0.0.0+1111111', db: 'down' },
      { version: '0.1.0+2222222', db: 'down' },
      { version: '0.1.0+2222222', db: 'ok' },
    ]);
    const result = await waitForRelease('https://app.example', '0.1.0+2222222', app.options);
    assert.deepEqual(result, { ok: true, seen: '0.1.0+2222222 (database ok)' });
    assert.equal(app.calls(), 4);
  });

  test('15.7 it gives up after the time limit and says what it last saw', async () => {
    const app = fakeApp([{ version: '0.0.0+1111111', db: 'ok' }]);
    const result = await waitForRelease('https://app.example', '0.1.0+2222222', app.options);
    assert.deepEqual(result, { ok: false, seen: '0.0.0+1111111 (database ok)' });
    assert.equal(app.calls(), 7);
  });
});
