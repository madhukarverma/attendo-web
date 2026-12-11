import 'server-only';
import * as Sentry from '@sentry/nextjs';
import { serverEnv } from '../env';
import { publicEnv } from '../public-env';
import { sentryOptions } from './options';

// OPS-N-001: server errors. instrumentation.ts calls this once when a server starts; Next.js then
// hands every uncaught request error to Sentry (onRequestError there).
export function initServerSentry(): void {
  Sentry.init(
    sentryOptions({
      dsn: publicEnv.NEXT_PUBLIC_SENTRY_DSN,
      release: serverEnv.VERCEL_GIT_COMMIT_SHA,
      environment: serverEnv.VERCEL_ENV,
    }),
  );
}
