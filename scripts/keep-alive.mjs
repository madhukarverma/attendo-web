// OPS-N-007 (spec 16.4, Stage 0 TG16 and clarification d): free Supabase projects pause after 7 days
// without activity, so a schedule every 3 days makes each project run a real database query.
// Usage (keep-alive.yml): SUPABASE_<NAME>_URL and SUPABASE_<NAME>_PUBLISHABLE_KEY for STAGING and
// PRODUCTION, APP_URL for the production app; node scripts/keep-alive.mjs.
//
// For each project it calls public.health() through the REST API, the same check /api/health makes.
// Until a project has its migrations (staging: TG9 Owner step; production: Stage 1's first
// release), health() is missing (404), so it lists Storage buckets instead, which the Storage API
// reads from Postgres. The production app's /api/health must answer db "ok" once production has
// health(); before that its answer is only logged.

const TIMEOUT_MS = 15_000;
const PROJECT_URL = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
export const PROJECTS = ['STAGING', 'PRODUCTION'];

/**
 * @typedef {{ name: string, url: string, key: string }} Project
 * @typedef {(input: string, init?: RequestInit) => Promise<Response>} Fetch
 */

/**
 * Reads the projects from the environment; returns the problems instead when a value is missing.
 * @param {Record<string, string | undefined>} env
 * @returns {{ projects: Project[], problems: string[] }}
 */
export function readProjects(env) {
  /** @type {Project[]} */
  const projects = [];
  /** @type {string[]} */
  const problems = [];
  for (const name of PROJECTS) {
    const url = env[`SUPABASE_${name}_URL`]?.trim().replace(/\/$/, '') ?? '';
    const key = env[`SUPABASE_${name}_PUBLISHABLE_KEY`]?.trim() ?? '';
    if (!PROJECT_URL.test(url))
      problems.push(`Set SUPABASE_${name}_URL to the project's https://<ref>.supabase.co address.`);
    if (key === '') problems.push(`Set SUPABASE_${name}_PUBLISHABLE_KEY (the public key).`);
    if (PROJECT_URL.test(url) && key !== '') projects.push({ name, url, key });
  }
  return { projects, problems };
}

/**
 * Makes the project run a database query. Throws when it can't.
 * @param {Project} project @param {Fetch} [fetchImpl]
 * @returns {Promise<'health' | 'storage'>} which call reached the database
 */
export async function pingProject({ name, url, key }, fetchImpl = fetch) {
  const headers = { apikey: key };
  const rpc = await fetchImpl(`${url}/rest/v1/rpc/health`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (rpc.ok) {
    const body = await rpc.json();
    if (body === 'ok') return 'health';
    throw new Error(`${name}: health() answered ${JSON.stringify(body)}`);
  }
  if (rpc.status !== 404) throw new Error(`${name}: health() answered HTTP ${String(rpc.status)}`);
  const storage = await fetchImpl(`${url}/storage/v1/bucket`, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!storage.ok) throw new Error(`${name}: Storage answered HTTP ${String(storage.status)}`);
  const buckets = await storage.json();
  if (!Array.isArray(buckets))
    throw new Error(`${name}: Storage answered something other than a list`);
  return 'storage';
}

/**
 * The production app's /api/health. Required to say db "ok" once production has health().
 * @param {string} appUrl @param {boolean} required @param {Fetch} [fetchImpl]
 * @returns {Promise<string>} a line for the log
 */
export async function checkApp(appUrl, required, fetchImpl = fetch) {
  const response = await fetchImpl(`${appUrl.replace(/\/$/, '')}/api/health`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  /** @type {{ status?: string, db?: string }} */
  const body = await response.json().catch(() => ({}));
  const line = `app /api/health: HTTP ${String(response.status)}, db ${String(body.db)}`;
  if (required && (response.status !== 200 || body.db !== 'ok'))
    throw new Error(`${line}; production has health(), so the app must reach it`);
  return required ? line : `${line} (not required until production has its migrations)`;
}

/**
 * The whole keep-alive: every project, then the app. Collects failures instead of stopping, so one
 * paused project doesn't hide the state of the other.
 * @param {Record<string, string | undefined>} env @param {Fetch} [fetchImpl]
 * @returns {Promise<{ lines: string[], failures: string[] }>}
 */
export async function run(env, fetchImpl = fetch) {
  const { projects, problems } = readProjects(env);
  if (problems.length > 0) return { lines: [], failures: problems };
  /** @type {string[]} */
  const lines = [];
  /** @type {string[]} */
  const failures = [];
  let productionHasHealth = false;
  for (const project of projects) {
    try {
      const via = await pingProject(project, fetchImpl);
      if (project.name === 'PRODUCTION') productionHasHealth = via === 'health';
      lines.push(`${project.name.toLowerCase()}: database queried (${via}).`);
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error));
    }
  }
  const appUrl = env.APP_URL?.trim();
  if (appUrl) {
    try {
      lines.push(await checkApp(appUrl, productionHasHealth, fetchImpl));
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error));
    }
  }
  return { lines, failures };
}

if (import.meta.main) {
  const { lines, failures } = await run(process.env);
  for (const line of lines) process.stdout.write(`${line}\n`);
  if (failures.length > 0) {
    process.stderr.write(`Keep-alive failed (OPS-N-007):\n- ${failures.join('\n- ')}\n`);
    process.exit(1);
  }
}
