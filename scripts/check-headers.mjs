// SEC-S-028 and Stage 0 decision D6: proves a deployment's security headers would grade A on
// securityheaders.com, which can't get past Vercel's preview protection. Fetches each page (with
// the protection bypass header when VERCEL_AUTOMATION_BYPASS_SECRET is set) and checks the six
// graded headers and the content security policy rules of ADR-0023 on each page, and that no
// response lets every origin read it (SEC-S-017): Vercel's CDN adds `*` to what it serves without
// a function unless the app names an origin, which `next start` never shows.
// Usage: node scripts/check-headers.mjs <base URL>, for example the Vercel preview or
// http://127.0.0.1:3100 after `next start`.

/** Pre-rendered public pages carry the static policy; sign-in screens the nonce policy. */
export const PAGES = [
  { path: '/', nonce: false },
  { path: '/sign-in', nonce: true },
];

/** SEC-S-017: more of what the CDN serves without a function: a file and the 404 page, twice. */
export const CORS_PROBES = [
  { path: '/favicon.ico', status: 200 },
  { path: '/no-such-page', status: 404 },
  { path: '/api/no-such-route', status: 404 },
];

/**
 * SEC-S-017: a `*` origin, alone or among others, lets every site read the response.
 * @param {Headers} headers
 * @returns {string[]} problems; empty when no origin is a wildcard
 */
export function checkCors(headers) {
  const cors = headers.get('access-control-allow-origin');
  return cors?.split(',').some((origin) => origin.trim() === '*')
    ? [`access-control-allow-origin allows every origin: ${cors}`]
    : [];
}

/** @param {string} policy @returns {Map<string, string[]>} directive to sources */
export function parseCsp(policy) {
  return new Map(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [String(name).toLowerCase(), sources]),
  );
}

/**
 * @param {Headers} headers
 * @param {{ nonce: boolean }} page whether the page must carry the nonce policy
 * @returns {string[]} problems; empty when every rule holds
 */
export function checkHeaders(headers, { nonce }) {
  const problems = [];
  const get = (/** @type {string} */ name) => headers.get(name) ?? '';
  /** @param {string} name @param {(v: string) => boolean} ok @param {string} why */
  const need = (name, ok, why) => {
    const value = headers.get(name);
    if (value === null) problems.push(`${name} is missing`);
    else if (!ok(value)) problems.push(`${name} ${why}: ${value}`);
  };

  need(
    'strict-transport-security',
    (v) =>
      Number(/max-age=(\d+)/i.exec(v)?.[1] ?? 0) >= 31_536_000 &&
      /includesubdomains/i.test(v) &&
      /preload/i.test(v),
    'needs max-age of a year or more, includeSubDomains and preload',
  );
  need('x-content-type-options', (v) => v.toLowerCase() === 'nosniff', 'must be nosniff');
  need(
    'referrer-policy',
    (v) => v.toLowerCase() === 'strict-origin-when-cross-origin',
    'must be strict-origin-when-cross-origin',
  );
  need(
    'permissions-policy',
    (v) => ['camera=()', 'microphone=()', 'geolocation=()'].every((p) => v.includes(p)),
    'must turn off camera, microphone and geolocation',
  );
  need('cross-origin-opener-policy', (v) => v === 'same-origin', 'must be same-origin');
  need('x-frame-options', (v) => v.toUpperCase() === 'DENY', 'must be DENY');
  problems.push(...checkCors(headers));

  const policy = get('content-security-policy');
  if (!policy) {
    problems.push('content-security-policy is missing');
    return problems;
  }
  const csp = parseCsp(policy);
  const sources = (/** @type {string} */ name) => csp.get(name) ?? [];
  const expect = (/** @type {string} */ name, /** @type {string[]} */ wanted) => {
    if (sources(name).join(' ') !== wanted.join(' '))
      problems.push(`CSP ${name} must be ${wanted.join(' ')}`);
  };
  expect('default-src', ["'self'"]);
  expect('object-src', ["'none'"]);
  expect('base-uri', ["'self'"]);
  expect('frame-ancestors', ["'none'"]);
  expect('form-action', ["'self'"]);
  const everySource = [...csp.values()].flat();
  for (const broad of ['*', 'https:', 'http:']) {
    if (everySource.includes(broad)) problems.push(`CSP allows any host (${broad})`);
  }
  const script = sources('script-src');
  if (script.includes("'unsafe-eval'")) problems.push("CSP script-src allows 'unsafe-eval'");
  if (nonce) {
    if (!script.some((s) => /^'nonce-[A-Za-z0-9+/=]{16,}'$/.test(s)))
      problems.push('CSP script-src has no nonce');
    if (!script.includes("'strict-dynamic'"))
      problems.push("CSP script-src lacks 'strict-dynamic'");
    if (script.includes("'unsafe-inline'"))
      problems.push("CSP script-src allows 'unsafe-inline' on a nonce page");
  }
  return problems;
}

/**
 * @param {string} base the deployment's address
 * @returns {(path: string) => Promise<Response>} what fetches a page or a file from it, and from
 *   nowhere else: the bypass goes with each request, and an address may come from the deployment
 */
export function fetcherFor(base) {
  // Vercel's "Protection Bypass for Automation" (SEC-S-019 stays on for people).
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();
  /** @type {Record<string, string>} */
  const headers = bypass ? { 'x-vercel-protection-bypass': bypass } : {};
  const { origin } = new URL(base);
  return async (path) => {
    const url = new URL(path, base);
    if (url.origin !== origin) throw new Error(`not on ${origin}`);
    return fetch(url, { headers, redirect: 'manual' });
  };
}

if (import.meta.main) {
  const base = process.argv[2];
  if (!base) {
    process.stderr.write('Usage: node scripts/check-headers.mjs <base URL>\n');
    process.exit(2);
  }
  const fetchPath = fetcherFor(base);
  const requests = [
    ...PAGES.map((page) => ({
      path: page.path,
      status: 200,
      check: (/** @type {Headers} */ headers) => checkHeaders(headers, page),
      held: 'every SEC-S-028 header and CSP rule holds',
    })),
    ...CORS_PROBES.map((probe) => ({ ...probe, check: checkCors, held: 'no wildcard origin' })),
  ];
  let failed = false;
  for (const { path, status, check, held } of requests) {
    const response = await fetchPath(path);
    const answered = `answered ${String(response.status)}, not ${String(status)}`;
    const problems =
      response.status === status
        ? check(response.headers)
        : [`${answered} (is the bypass secret set?)`];
    if (problems.length > 0) {
      failed = true;
      process.stderr.write(`${path}:\n${problems.map((p) => `  ${p}`).join('\n')}\n`);
    } else {
      process.stdout.write(`${path}: ${held}.\n`);
    }
  }
  process.exit(failed ? 1 : 0);
}
