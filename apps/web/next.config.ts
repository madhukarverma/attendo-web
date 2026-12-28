import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';
import createNextIntlPlugin from 'next-intl/plugin';
import { buildServiceWorker } from './serwist.config';
import { parsePublicEnv, parseServerEnv } from './src/lib/env-schema';
import { corsRule, securityHeaders } from './src/lib/security/headers';
import { siteUrlFrom } from './src/lib/site-origin';

// next-intl reads the single locale and its messages from this file (spec 4.7).
const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const nextConfig: NextConfig = {
  // PERF-N-010: the React Compiler memoises components, so no manual useMemo or memo.
  reactCompiler: true,
  // 4.8: `next build` writes the service worker too.
  compiler: { runAfterProductionCompile: buildServiceWorker },
  poweredByHeader: false,
  // `next dev` would otherwise write an AGENTS.md here; the CLAUDE.md maps and .claude/rules are
  // the agent guidance for this repo.
  agentRules: false,
  reactStrictMode: true,
  typedRoutes: true,
  // SEC-S-026: no source maps in the browser.
  productionBrowserSourceMaps: false,
  // Workspace packages ship TypeScript and CSS source, compiled by Next.js.
  transpilePackages: ['@attendo/core', '@attendo/ui'],
  // SEC-S-028: on every response. The content security policy comes from the proxy. SEC-S-017:
  // the site's own origin, the only one allowed to read a response (headers.ts says why), from
  // the two variables checked as SITE_URL reads them. Only `next build` and `next dev` call this.
  headers() {
    const site = siteUrlFrom({
      NEXT_PUBLIC_SITE_URL: parsePublicEnv(process.env).NEXT_PUBLIC_SITE_URL,
      VERCEL_PROJECT_PRODUCTION_URL: parseServerEnv(process.env).VERCEL_PROJECT_PRODUCTION_URL,
    });
    return Promise.resolve([
      { source: '/:path*', headers: [...securityHeaders] },
      corsRule(site.origin),
    ]);
  },
};

export default function config(phase: string): NextConfig {
  // SEC-S-002: a missing or malformed variable fails the build (on Vercel too), not the first
  // request. `next dev` and `next start` check again at start-up (instrumentation.ts).
  // `next typegen` (run by lint and typecheck) loads this file in the build phase too, but needs
  // no environment, so it skips the check.
  const typegen = process.argv.includes('typegen');
  if (phase === PHASE_PRODUCTION_BUILD && !typegen) {
    const warn = (message: string) => {
      process.emitWarning(message);
    };
    parsePublicEnv(process.env, warn);
    parseServerEnv(process.env, warn);
  }
  return withNextIntl(nextConfig);
}
