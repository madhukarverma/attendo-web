import 'server-only';
import { createHash } from 'node:crypto';
import { systemClock, type Clock } from '@attendo/core';

// OPS-N-002: one JSON line per event with time, level, route, code, duration and a hashed user
// ID. There is no free-text field, so personal data has nowhere to go (0.4 rule 10): callers pass
// codes and counts only, and the logger copies only the keys below.

export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEvent {
  /** The route pattern, such as `/api/health`, never a URL with IDs or a query. */
  route: string;
  /** An error code (spec 17) such as `SYS-900`, or a snake_case outcome such as `ok`. */
  code?: string;
  durationMs?: number;
  /** Hashed before it's written. */
  userId?: string;
  /** Job counts (OPS-N-004): names in snake_case, finite numbers. */
  counts?: Record<string, number>;
}

interface LogLine {
  time: string;
  level: LogLevel;
  route: string;
  code?: string;
  duration_ms?: number;
  user?: string;
  counts?: Record<string, number>;
}

export type LogWriter = (level: LogLevel, line: string) => void;

/** The first 16 hex characters of the SHA-256 of a user ID: enough to follow one user's events. */
export function hashUserId(userId: string): string {
  return createHash('sha256').update(userId, 'utf8').digest('hex').slice(0, 16);
}

const COUNT_NAME = /^[a-z][a-z0-9_]{0,39}$/;
/** An error code (spec 17) or a snake_case word: anything else is replaced, never written. */
const CODE = /^(?:[A-Z]{2,6}-\d{3}|[a-z][a-z0-9_]{0,39})$/;

function cleanCounts(counts: Record<string, number>): Record<string, number> {
  return Object.fromEntries(
    Object.entries(counts).filter(
      ([name, value]) =>
        COUNT_NAME.test(name) && typeof value === 'number' && Number.isFinite(value),
    ),
  );
}

/** Vercel keeps both streams; warnings and errors go to stderr so its log levels match. */
const writeToProcess: LogWriter = (level, line) => {
  (level === 'info' ? process.stdout : process.stderr).write(`${line}\n`);
};

export function createLogger({
  clock = systemClock,
  write = writeToProcess,
}: { clock?: Clock; write?: LogWriter } = {}) {
  function log(level: LogLevel, event: LogEvent): void {
    const line: LogLine = { time: clock.now().toISOString(), level, route: event.route };
    if (event.code !== undefined) line.code = CODE.test(event.code) ? event.code : 'invalid_code';
    if (event.durationMs !== undefined) line.duration_ms = Math.round(event.durationMs);
    if (event.userId !== undefined) line.user = hashUserId(event.userId);
    if (event.counts !== undefined) line.counts = cleanCounts(event.counts);
    write(level, JSON.stringify(line));
  }
  return {
    info: (event: LogEvent) => {
      log('info', event);
    },
    warn: (event: LogEvent) => {
      log('warn', event);
    },
    error: (event: LogEvent) => {
      log('error', event);
    },
  };
}

export type Logger = ReturnType<typeof createLogger>;

export const logger = createLogger();
