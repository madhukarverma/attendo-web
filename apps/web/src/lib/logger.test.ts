import { fixedClock } from '@attendo/core';
import { describe, expect, it } from 'vitest';
import { createLogger, hashUserId, type LogEvent, type LogLevel } from './logger';

function capture() {
  const lines: { level: LogLevel; line: Record<string, unknown> }[] = [];
  const logger = createLogger({
    clock: fixedClock('2026-09-15T03:30:00Z'),
    write: (level, line) => {
      lines.push({ level, line: JSON.parse(line) as Record<string, unknown> });
    },
  });
  return { logger, lines };
}

const userId = '0195f3a2-7c4e-7b1d-9a5e-3f2b8c6d4e1a';

describe('OPS-N-002 structured logs', () => {
  it('OPS-N-002 writes one JSON line with time, level, route, code, duration and hashed user', () => {
    const { logger, lines } = capture();
    logger.info({ route: '/api/health', code: 'ok', durationMs: 12.6, userId });
    expect(lines).toEqual([
      {
        level: 'info',
        line: {
          time: '2026-09-15T03:30:00.000Z',
          level: 'info',
          route: '/api/health',
          code: 'ok',
          duration_ms: 13,
          user: hashUserId(userId),
        },
      },
    ]);
  });

  it('OPS-N-002 never writes the raw user ID', () => {
    const { logger, lines } = capture();
    logger.warn({ route: '/app', userId });
    const written = JSON.stringify(lines);
    expect(written).not.toContain(userId);
    expect(hashUserId(userId)).toMatch(/^[0-9a-f]{16}$/);
    expect(hashUserId(userId)).toBe(hashUserId(userId));
  });

  it('OPS-N-002 copies only the known keys, so stray data is dropped', () => {
    const { logger, lines } = capture();
    const event = {
      route: '/api/internal/tick',
      code: 'SYS-900',
      email: 'student@example.com',
      message: 'boom at /home/user',
    } as LogEvent;
    logger.error(event);
    expect(Object.keys(lines[0]?.line ?? {})).toEqual(['time', 'level', 'route', 'code']);
    expect(JSON.stringify(lines)).not.toMatch(/student@example\.com|boom/);
  });

  it('OPS-N-002 writes a code only when it is an error code or a snake_case word', () => {
    const { logger, lines } = capture();
    logger.info({ route: '/a', code: 'SYS-900' });
    logger.info({ route: '/a', code: 'cron_secret_unset' });
    logger.info({ route: '/a', code: 'failed for student@example.com' });
    expect(lines.map(({ line }) => line.code)).toEqual([
      'SYS-900',
      'cron_secret_unset',
      'invalid_code',
    ]);
  });

  it('OPS-N-002 keeps only snake_case counts with finite numbers', () => {
    const { logger, lines } = capture();
    logger.info({
      route: '/api/internal/daily',
      counts: { purged: 2, groups_archived: 1, 'user@x': 3, bad: Number.NaN },
    });
    expect(lines[0]?.line.counts).toEqual({ purged: 2, groups_archived: 1 });
  });

  it('OPS-N-002 sends warnings and errors as their own level', () => {
    const { logger, lines } = capture();
    logger.warn({ route: '/a' });
    logger.error({ route: '/b' });
    expect(lines.map(({ level }) => level)).toEqual(['warn', 'error']);
  });
});
