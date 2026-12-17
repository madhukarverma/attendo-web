// Spec 15.7 (Stage 1 TG15): the checks and the waits of the Release workflow (release.yml), one
// subcommand each, so the workflow stays a list of steps.
// Usage:
//   node scripts/release.mjs green <sha>          the CI jobs for the commit all passed
//                                                  (GITHUB_TOKEN, GITHUB_REPOSITORY)
//   node scripts/release.mjs version              prints apps/web's version, once no changeset waits
//   node scripts/release.mjs backup <repo> [--check]
//                                                  16.4: runs <repo>'s backup of production and waits
//                                                  for it; --check only sees that it can (BACKUPS_TOKEN)
//   node scripts/release.mjs live <app URL> <v>   waits until the app's /api/health reports v
//   node scripts/release.mjs notes <version>      prints the version's part of apps/web/CHANGELOG.md

import { readdir, readFile } from 'node:fs/promises';

/** The jobs of ci.yml that run on every push to main. */
export const CI_JOBS = ['ci', 'security', 'db', 'web (build and smoke)'];

/** The private repository's backup workflow (docs/runbooks/restore.md, One-time setup). */
export const BACKUP_WORKFLOW = 'backup.yml';

/**
 * @typedef {{ name: string, status: string, conclusion: string | null, started_at: string | null }} CheckRun
 * @typedef {(input: string, init?: RequestInit) => Promise<Response>} Fetch
 * @typedef {{ sleep: (ms: number) => Promise<void>, now?: () => number, everyMs?: number, timeoutMs?: number }} Wait
 */

/** @param {string} token */
const githubHeaders = (token) => ({
  authorization: `Bearer ${token}`,
  accept: 'application/vnd.github+json',
});

/**
 * Runs `done` every `everyMs` until it returns true (then true), or until `timeoutMs` has passed
 * (then false). Both waits of a release use it: the backup run and the deployment.
 * @param {() => Promise<boolean>} done
 * @param {{ sleep: (ms: number) => Promise<void>, now?: () => number, everyMs: number, timeoutMs: number }} wait
 */
async function poll(done, { sleep, now = Date.now, everyMs, timeoutMs }) {
  const until = now() + timeoutMs;
  for (;;) {
    if (await done()) return true;
    if (now() >= until) return false;
    await sleep(everyMs);
  }
}

/**
 * What stops a release of the commit: a CI job that has no run, hasn't finished or didn't pass.
 * A re-run leaves the earlier run listed, so each job's newest run counts.
 * @param {CheckRun[]} runs
 * @returns {string[]}
 */
export function ciProblems(runs) {
  return CI_JOBS.flatMap((job) => {
    const [latest] = runs
      .filter((run) => run.name === job)
      .sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));
    if (!latest) return [`${job}: no run for this commit`];
    if (latest.status !== 'completed') return [`${job}: still ${latest.status}`];
    if (latest.conclusion !== 'success') return [`${job}: ${String(latest.conclusion)}`];
    return [];
  });
}

/**
 * The changesets not yet applied: Markdown files in .changeset/ other than its README. A
 * release starts only once `changeset version` has used them all (CONTRIBUTING.md).
 * @param {string[]} files
 */
export function pendingChangesets(files) {
  return files.filter((file) => file.endsWith('.md') && file !== 'README.md');
}

/**
 * One version's notes in a Changesets CHANGELOG.md: the lines under "## <version>", up to the
 * next version. Null when the file has no such version.
 * @param {string} changelog
 * @param {string} version
 */
export function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) return null;
  const next = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines
    .slice(start + 1, next === -1 ? undefined : next)
    .join('\n')
    .trim();
}

/**
 * Spec 16.4: the extra backup before production's migrations. attendo-web is public, so the backup
 * runs in the private attendo-backups repository (D3, docs/runbooks/restore.md): this starts its
 * backup workflow for production and waits for that run to end. The token may only run that
 * repository's workflows (Actions read and write).
 * @param {string} repository
 * @param {string} token
 * @param {Wait & { fetchImpl?: Fetch }} options
 * @returns {Promise<{ ok: boolean, detail: string }>}
 */
export async function runBackup(repository, token, options) {
  const { fetchImpl = fetch, ...wait } = options;
  const api = `https://api.github.com/repos/${repository}/actions`;
  const dispatched = await fetchImpl(`${api}/workflows/${BACKUP_WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: githubHeaders(token),
    body: JSON.stringify({
      ref: 'main',
      inputs: { environment: 'production' },
      return_run_details: true,
    }),
  });
  if (dispatched.status !== 200) {
    return {
      ok: false,
      detail: `GitHub answered ${String(dispatched.status)} to the backup request`,
    };
  }
  /** @type {{ workflow_run_id: number, html_url: string }} */
  const { workflow_run_id: id, html_url: url } = await dispatched.json();
  let conclusion = 'not finished in time';
  await poll(
    async () => {
      const response = await fetchImpl(`${api}/runs/${String(id)}`, {
        headers: githubHeaders(token),
      });
      if (!response.ok) return false;
      /** @type {{ status: string, conclusion: string | null }} */
      const run = await response.json();
      if (run.status !== 'completed') return false;
      conclusion = String(run.conclusion);
      return true;
    },
    { everyMs: 15_000, timeoutMs: 1_800_000, ...wait },
  );
  return { ok: conclusion === 'success', detail: `${url}: ${conclusion}` };
}

/**
 * What stops runBackup, found without running it (the dry run): no token, or a backup workflow
 * the token can't see or that is turned off. Null when nothing does.
 * @param {string} repository
 * @param {string | undefined} token
 * @param {Fetch} [fetchImpl]
 */
export async function backupProblem(repository, token, fetchImpl = fetch) {
  if (!token) return 'BACKUPS_DISPATCH_TOKEN is missing from the production environment';
  const response = await fetchImpl(
    `https://api.github.com/repos/${repository}/actions/workflows/${BACKUP_WORKFLOW}`,
    { headers: githubHeaders(token) },
  );
  if (!response.ok) {
    return `GitHub answered ${String(response.status)} for ${repository}'s ${BACKUP_WORKFLOW}`;
  }
  /** @type {{ state?: unknown }} */
  const workflow = await response.json();
  if (workflow.state === 'active') return null;
  return `${repository}'s ${BACKUP_WORKFLOW} is ${String(workflow.state)}`;
}

/**
 * Asks the app's /api/health until it reports `expected` (`0.1.0+abc1234`, see appVersion in
 * apps/web/src/server/health.ts) with its database up, or until `timeoutMs` has passed.
 * @param {string} appUrl
 * @param {string} expected
 * @param {Wait & { fetchImpl?: Fetch }} options
 * @returns {Promise<{ ok: boolean, seen: string }>}
 */
export async function waitForRelease(appUrl, expected, options) {
  const { fetchImpl = fetch, ...wait } = options;
  let seen = 'no answer';
  const ok = await poll(
    async () => {
      try {
        const response = await fetchImpl(`${appUrl}/api/health`, {
          signal: AbortSignal.timeout(10_000),
        });
        /** @type {{ version?: unknown, db?: unknown }} */
        const body = await response.json();
        seen = `${String(body.version)} (database ${String(body.db)})`;
        return body.version === expected && body.db === 'ok';
      } catch (error) {
        seen = error instanceof Error ? error.message : String(error);
        return false;
      }
    },
    { everyMs: 10_000, timeoutMs: 900_000, ...wait },
  );
  return { ok, seen };
}

/** @param {string} message */
function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

/** @param {string} sha */
async function green(sha) {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_REPOSITORY) fail('GITHUB_TOKEN and GITHUB_REPOSITORY are needed.');
  const response = await fetch(
    `https://api.github.com/repos/${String(GITHUB_REPOSITORY)}/commits/${sha}/check-runs?per_page=100`,
    { headers: githubHeaders(String(GITHUB_TOKEN)) },
  );
  if (!response.ok) fail(`GitHub answered ${String(response.status)} for the check runs.`);
  /** @type {{ check_runs: CheckRun[] }} */
  const { check_runs: runs } = await response.json();
  const problems = ciProblems(runs);
  if (problems.length > 0) fail(`main isn't green at ${sha}:\n- ${problems.join('\n- ')}`);
  process.stdout.write(`CI passed at ${sha}: ${CI_JOBS.join(', ')}.\n`);
}

async function version() {
  /** @type {{ version: string }} */
  const pkg = JSON.parse(await readFile('apps/web/package.json', 'utf8'));
  const pending = pendingChangesets(await readdir('.changeset'));
  if (pending.length > 0) {
    fail(
      `Changesets wait in .changeset (${pending.join(', ')}): merge a PR that runs \`pnpm changeset version\` first.`,
    );
  }
  if (pkg.version === '0.0.0') fail('apps/web is still 0.0.0: nothing has been versioned.');
  process.stdout.write(`${pkg.version}\n`);
}

/** @param {string} repository @param {boolean} checkOnly */
async function backup(repository, checkOnly) {
  const token = process.env.BACKUPS_TOKEN;
  const problem = await backupProblem(repository, token);
  if (problem) fail(`The 16.4 backup can't run: ${problem} (docs/runbooks/restore.md).`);
  if (checkOnly) {
    process.stdout.write(`${repository} can back up production.\n`);
    return;
  }
  const result = await runBackup(repository, String(token), {
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
  if (!result.ok) fail(`The production backup didn't pass: ${result.detail}.`);
  process.stdout.write(`Production backed up: ${result.detail}.\n`);
}

/** @param {string} appUrl @param {string} expected */
async function live(appUrl, expected) {
  const result = await waitForRelease(appUrl, expected, {
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
  if (!result.ok) fail(`${appUrl} didn't report ${expected} in time; last seen: ${result.seen}.`);
  process.stdout.write(`${appUrl} runs ${expected}.\n`);
}

/** @param {string} wanted */
async function notes(wanted) {
  const section = changelogSection(await readFile('apps/web/CHANGELOG.md', 'utf8'), wanted);
  if (section === null) fail(`apps/web/CHANGELOG.md has no "## ${wanted}".`);
  process.stdout.write(`${String(section)}\n`);
}

if (import.meta.main) {
  const [command, first = '', second = ''] = process.argv.slice(2);
  if (command === 'green' && first) await green(first);
  else if (command === 'version') await version();
  else if (command === 'backup' && first) await backup(first, second === '--check');
  else if (command === 'live' && first && second) await live(first, second);
  else if (command === 'notes' && first) await notes(first);
  else
    fail(
      'Usage: node scripts/release.mjs green <sha> | version | backup <repo> [--check] | live <url> <version> | notes <version>',
    );
}
