import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// next-intl reads the single locale and its messages from this file (spec 4.7).
const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const nextConfig: NextConfig = {
  // PERF-N-010: the React Compiler memoises components, so no manual useMemo or memo.
  reactCompiler: true,
  poweredByHeader: false,
  reactStrictMode: true,
  typedRoutes: true,
  // Workspace packages ship TypeScript and CSS source, compiled by Next.js.
  transpilePackages: ['@attendo/ui'],
};

export default withNextIntl(nextConfig);
