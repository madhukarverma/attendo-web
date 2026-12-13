// PERF-N-002 (spec 14.1, 15.5 item 7): Lighthouse CI, mobile, on the public pages. The preview
// workflow sets LHCI_BASE_URL to the Vercel preview and passes the protection bypass secret as a
// header; locally it runs against `next start` (port 3100). /app joins once Stage 1 can sign a
// seeded test user in (90 or more there).
const base = process.env.LHCI_BASE_URL ?? 'http://127.0.0.1:3100';
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();

module.exports = {
  ci: {
    collect: {
      url: [`${base}/`, `${base}/sign-in`],
      numberOfRuns: 3,
      settings: {
        // Lighthouse's default is mobile: a mid-range phone on a throttled 4G connection.
        chromeFlags: '--headless --no-sandbox --disable-gpu --disable-dev-shm-usage',
        // Chrome adds extra headers to every request, whatever the host. Sentry only gets traffic
        // when an error happens; block it so the bypass secret can't reach it. Other outside
        // hosts (Turnstile on /sign-in from Stage 1) need the same care: STATUS.md.
        blockedUrlPatterns: ['*.sentry.io/*'],
        ...(bypass
          ? { extraHeaders: JSON.stringify({ 'x-vercel-protection-bypass': bypass }) }
          : {}),
      },
    },
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '.*',
          assertions: {
            'categories:performance': [
              'error',
              { minScore: 0.95, aggregationMethod: 'median-run' },
            ],
          },
        },
        {
          // PUB-N-013 on `/`: Accessibility 100 fails the check. Best Practices and SEO 100 are
          // proved on `next start` (stage-01-evidence.md); here they only warn, because Vercel
          // marks previews noindex (SEO's "is crawlable") and may add its toolbar script.
          matchingUrlPattern: '/$',
          assertions: {
            'categories:accessibility': ['error', { minScore: 1, aggregationMethod: 'median-run' }],
            'categories:best-practices': ['warn', { minScore: 1, aggregationMethod: 'median-run' }],
            'categories:seo': ['warn', { minScore: 1, aggregationMethod: 'median-run' }],
          },
        },
      ],
    },
    // Kept on disk only: a report records the request headers, the bypass secret included, so it
    // is never uploaded or published.
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
