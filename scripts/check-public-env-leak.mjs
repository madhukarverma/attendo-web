// SEC-S-001: no server-only value reaches the browser. Builds apps/web with a unique dummy value
// for every server-only name in apps/web/.env.example, then searches everything the browser can
// download for each one: public (with the service worker, which the build writes there),
// .next/static, and the pre-rendered pages and bodies in .next/server.
// Usage: node scripts/check-public-env-leak.mjs [--no-build]. CI's web job builds this way, so the
// smoke tests run on the same build. The public Supabase values must be set (SEC-S-002).
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Not secret and can't carry a unique marker, so they aren't searched for. */
const NOT_SEARCHED = new Set(['SMTP_PORT']);

/** @param {string} envExample the text of .env.example @returns {string[]} server-only names */
export function serverOnlyNames(envExample) {
  return envExample
    .split(/\r?\n/)
    .map((row) => /^([A-Z][A-Z0-9_]*)=/.exec(row)?.[1])
    .filter((name) => name !== undefined && !name.startsWith('NEXT_PUBLIC_'));
}

/**
 * A value per name that passes the env schema and contains a marker found nowhere else.
 * @param {string[]} names
 * @param {string} [seed] random by default
 * @returns {{ values: Record<string, string>, markers: Record<string, string> }}
 */
export function dummyValues(names, seed = randomBytes(6).toString('hex')) {
  /** @type {Record<string, string>} */
  const values = {};
  /** @type {Record<string, string>} */
  const markers = {};
  for (const [index, name] of names.entries()) {
    // The closing "q" keeps marker 1 from being a prefix of marker 10.
    const marker = `leak${seed}x${String(index)}q`;
    if (name === 'SMTP_PORT') {
      values[name] = '2525';
      continue;
    }
    if (name.endsWith('_URL') && name !== 'SUPABASE_DB_URL') {
      values[name] = `https://${marker}.leakcheck.invalid`;
    } else if (name === 'VAPID_SUBJECT') {
      values[name] = `mailto:${marker}@leakcheck.invalid`;
    } else if (name.endsWith('_EMAIL') || name === 'SMTP_FROM') {
      values[name] = `${marker}@leakcheck.invalid`;
    } else {
      values[name] = `${marker}-${'z'.repeat(40)}`;
    }
    if (!NOT_SEARCHED.has(name)) markers[name] = marker;
  }
  return { values, markers };
}

/** @param {string} dir @returns {string[]} every file below dir */
function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesIn(full) : [full];
  });
}

/** Pre-rendered output in .next/server that is sent as is: pages, RSC payloads, route bodies. */
const PRERENDERED = /\.(html|rsc|body|meta)$/;

/**
 * @param {string} web the app's folder, built
 * @returns {string[]} every file a browser can receive without server code running
 */
export function browserFiles(web) {
  const server = path.join(web, '.next/server');
  return [
    ...filesIn(path.join(web, 'public')),
    ...filesIn(path.join(web, '.next/static')),
    ...(existsSync(server) ? filesIn(server).filter((f) => PRERENDERED.test(f)) : []),
  ];
}

/**
 * @param {string[]} files
 * @param {Record<string, string>} markers name to marker
 * @param {string} [base] paths in the result are relative to it
 * @returns {string[]} "NAME in file" for every marker found
 */
export function findLeaks(files, markers, base = '.') {
  const found = [];
  for (const file of files) {
    const text = readFileSync(file, 'latin1');
    for (const [name, marker] of Object.entries(markers)) {
      if (text.includes(marker)) found.push(`${name} in ${path.relative(base, file)}`);
    }
  }
  return found;
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  const web = path.join(root, 'apps/web');
  const names = serverOnlyNames(readFileSync(path.join(web, '.env.example'), 'utf8'));
  const { values, markers } = dummyValues(names);
  if (!process.argv.includes('--no-build')) {
    const build = spawnSync('pnpm', ['--filter', '@attendo/web', 'build'], {
      cwd: root,
      env: { ...process.env, ...values },
      stdio: 'inherit',
    });
    if (build.status !== 0) process.exit(build.status ?? 1);
  }
  const files = browserFiles(web);
  const leaks = findLeaks(files, markers, web);
  if (leaks.length > 0) {
    process.stderr.write(
      `Server-only values reached the browser bundle (SEC-S-001). Read them only in server code (serverEnv):\n${leaks.map((l) => `  ${l}`).join('\n')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write(
    `Public-env leak check: ${String(Object.keys(markers).length)} server-only values, none in ${String(files.length)} files the browser can download.\n`,
  );
}
