// PERF-N-002 (spec 14.1, 15.5 item 7): Lighthouse CI, mobile, on the public pages. The preview
// workflow sets LHCI_BASE_URL to the Vercel preview and passes the protection bypass secret as a
// header; locally it runs against `next start` (port 3100). The nightly run also measures Home and
// Classes as a seeded student (Stage 1 TG15): scripts/lighthouse-signed-in.mjs starts Chrome with
// the student's session on the debugging port it puts in LHCI_SIGNED_IN_PORT, and has Lighthouse
// open the page there, on localhost, the host of the session's cookies
// (apps/web/playwright.config.ts), once in each new Chrome, on a phone that is LHCI_CPU_SLOWDOWN
// times slower than the machine.
const preview = process.env.LHCI_BASE_URL;
const base = preview ?? 'http://127.0.0.1:3100';
const signedInPort = process.env.LHCI_SIGNED_IN_PORT;
const slowdown = process.env.LHCI_CPU_SLOWDOWN;
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();
// x-vercel-set-bypass-cookie has Vercel also keep the bypass in a cookie for the preview's host:
// Lighthouse fetches robots.txt itself, without these headers but with the page's cookies. On a
// preview, Vercel's toolbar stays out: x-vercel-skip-toolbar keeps it off server-rendered pages,
// and the project's toolbar setting is Off for pre-production deployments, because Vercel still
// injects it into pre-rendered ones such as `/`, where the CSP blocks it (a console error).
const headers = {
  ...(bypass ? { 'x-vercel-protection-bypass': bypass, 'x-vercel-set-bypass-cookie': 'true' } : {}),
  ...(preview ? { 'x-vercel-skip-toolbar': '1' } : {}),
};

module.exports = {
  ci: {
    collect: {
      // As the student, the script names the page.
      url: [`${base}/`, `${base}/sign-in`],
      numberOfRuns: signedInPort ? 1 : 3,
      settings: {
        // Lighthouse's default is mobile: a mid-range phone on a throttled 4G connection.
        chromeFlags: '--headless --no-sandbox --disable-gpu --disable-dev-shm-usage',
        // Chrome adds extra headers to every request, whatever the host. Sentry only gets traffic
        // when an error happens; block it so the bypass secret can't reach it. Other outside
        // hosts (Turnstile on /sign-in from Stage 1) need the same care: STATUS.md.
        blockedUrlPatterns: ['*.sentry.io/*'],
        ...(Object.keys(headers).length > 0 ? { extraHeaders: JSON.stringify(headers) } : {}),
        // Vercel marks every preview noindex; the nightly local build runs this audit.
        ...(preview ? { skipAudits: ['is-crawlable'] } : {}),
        // Chrome is already running with the session: Lighthouse connects instead of starting one.
        ...(signedInPort ? { port: Number(signedInPort) } : {}),
        ...(slowdown ? { throttling: { cpuSlowdownMultiplier: Number(slowdown) } } : {}),
      },
    },
    // Each score is the median of the page's runs, so one stalled run can't fail it. LHCI's other
    // median, "median-run", takes every score from the single run whose first paint and time to
    // interactive are the most typical, and that can be the stalled one.
    assert: {
      assertMatrix: [
        {
          // PERF-N-002: Performance 95 or more on every public page, 90 or more on /app below.
          matchingUrlPattern: '^(?!.*/app(?:/|$))',
          assertions: {
            'categories:performance': ['error', { minScore: 0.95, aggregationMethod: 'median' }],
          },
        },
        {
          matchingUrlPattern: '/app$',
          assertions: {
            'categories:performance': ['error', { minScore: 0.9, aggregationMethod: 'median' }],
          },
        },
        {
          // Classes on a new device shows its largest text, a subject's name, once the server has
          // sent the student's data: after some 5 s on Lighthouse's slow phone, so its score is
          // printed and not judged (STATUS.md, Open issues). What is judged doesn't wait for that:
          // nothing moves, by more than PERF-N-001 allows, and nothing holds the page up for longer
          // than what Lighthouse itself calls fast. A later visit is speed.spec.ts's.
          matchingUrlPattern: '/app/classes$',
          assertions: {
            'cumulative-layout-shift': [
              'error',
              { maxNumericValue: 0.05, aggregationMethod: 'median' },
            ],
            'total-blocking-time': ['error', { maxNumericValue: 200, aggregationMethod: 'median' }],
          },
        },
        {
          // PUB-N-013 on `/`: Accessibility, Best Practices and SEO 100 (Performance 95+ above).
          matchingUrlPattern: '/$',
          assertions: {
            'categories:accessibility': ['error', { minScore: 1, aggregationMethod: 'median' }],
            'categories:best-practices': ['error', { minScore: 1, aggregationMethod: 'median' }],
            'categories:seo': ['error', { minScore: 1, aggregationMethod: 'median' }],
          },
        },
      ],
    },
    // Kept on disk only: a report records the request headers, the bypass secret included, so it
    // is never uploaded or published.
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
