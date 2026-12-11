import 'server-only';
import type { Clock } from '@attendo/core';
import packageJson from '../../package.json';
import { serverEnv } from '../lib/env';

// OPS-N-003: `/api/health` answers { status, version, db, time } and nothing else (no secrets,
// no counts). It calls the database's health() function, which also keeps the free Supabase
// project awake (OPS-N-007), and answers 503 when the database is down so UptimeRobot alerts.
// The database call itself is in health-db.ts.

export interface HealthBody {
  status: 'ok' | 'degraded';
  version: string;
  db: 'ok' | 'down';
  time: string;
}

export interface HealthDeps {
  pingDb: () => Promise<boolean>;
  clock: Clock;
  version: string;
}

export async function checkHealth({
  pingDb,
  clock,
  version,
}: HealthDeps): Promise<{ status: 200 | 503; body: HealthBody }> {
  const dbUp = await pingDb().catch(() => false);
  return {
    status: dbUp ? 200 : 503,
    body: {
      status: dbUp ? 'ok' : 'degraded',
      version,
      db: dbUp ? 'ok' : 'down',
      time: clock.now().toISOString(),
    },
  };
}

/** The release from package.json (Changesets), plus the short commit on Vercel: `0.1.0+68125c7`. */
export function appVersion(commitSha = serverEnv.VERCEL_GIT_COMMIT_SHA): string {
  return commitSha ? `${packageJson.version}+${commitSha.slice(0, 7)}` : packageJson.version;
}
