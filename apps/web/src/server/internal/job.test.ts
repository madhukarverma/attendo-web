import { fixedClock } from '@attendo/core';
import { describe, expect, it, vi } from 'vitest';
import { errorBody } from '../../lib/errors';
import { createLogger, type LogLevel } from '../../lib/logger';
import { CRON_SECRET_HEADER } from './guard';
import { internalJob, placeholderJob, type Job } from './job';

const secret = 'k'.repeat(48);

/** `configured` null means CRON_SECRET is unset. */
function setup(job: Job = placeholderJob, configured: string | null = secret) {
  const lines: { level: LogLevel; line: string }[] = [];
  const logger = createLogger({
    clock: fixedClock(),
    write: (level, line) => {
      lines.push({ level, line });
    },
  });
  const report = vi.fn<(error: unknown, code: string) => void>();
  const POST = internalJob('tick', job, {
    secret: () => configured ?? undefined,
    logger,
    clock: fixedClock(),
    report,
  });
  return { POST, lines, report };
}

function call(POST: (request: Request) => Promise<Response>, header?: string) {
  const headers = new Headers(header === undefined ? {} : { [CRON_SECRET_HEADER]: header });
  return POST(new Request('https://attendo.test/api/internal/tick', { method: 'POST', headers }));
}

describe('SEC-S-005 internal jobs', () => {
  it('SEC-S-005 runs the job with the right secret and logs counts only', async () => {
    const job = vi.fn<Job>(() => Promise.resolve({ counts: { sent: 3 } }));
    const { POST, lines } = setup(job);
    const response = await call(POST, secret);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ ok: true, job: 'tick', counts: { sent: 3 } });
    expect(job).toHaveBeenCalledOnce();
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]?.line ?? '{}')).toMatchObject({
      level: 'info',
      route: '/api/internal/tick',
      code: 'ok',
      counts: { sent: 3 },
    });
  });

  it('SEC-S-005 answers 401 with no body for a missing or wrong secret, without running the job', async () => {
    const job = vi.fn<Job>(placeholderJob);
    const { POST } = setup(job);
    for (const header of [undefined, 'short', 'w'.repeat(48)]) {
      const response = await call(POST, header);
      expect(response.status).toBe(401);
      expect(await response.text()).toBe('');
    }
    expect(job).not.toHaveBeenCalled();
  });

  it('SEC-S-005 fails closed when CRON_SECRET is unset: the same 401, a different log code', async () => {
    const job = vi.fn<Job>(placeholderJob);
    const { POST, lines } = setup(job, null);
    const response = await call(POST, secret);
    expect(response.status).toBe(401);
    expect(await response.text()).toBe('');
    expect(job).not.toHaveBeenCalled();
    expect(lines[0]?.level).toBe('warn');
    expect(JSON.parse(lines[0]?.line ?? '{}')).toMatchObject({ code: 'cron_secret_unset' });
  });

  it('SEC-S-005 logs a refused call as a warning with the code unauthorized', async () => {
    const { POST, lines } = setup();
    await call(POST, 'w'.repeat(48));
    expect(lines[0]?.level).toBe('warn');
    expect(JSON.parse(lines[0]?.line ?? '{}')).toMatchObject({ code: 'unauthorized' });
  });
});

describe('SEC-S-025 a failing job', () => {
  it('SEC-S-025 answers SYS-900 with no stack trace or thrown message, and logs only the code', async () => {
    const leak = 'student@example.com could not be purged';
    const thrown = new Error(leak);
    const { POST, lines } = setup(() => Promise.reject(thrown));
    const response = await call(POST, secret);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual(errorBody('SYS-900'));
    expect(text).not.toContain(leak);
    expect(text).not.toMatch(/stack|\bat \S+:\d+/);
    expect(lines.map(({ line }) => line).join('\n')).not.toContain('student@example.com');
    expect(JSON.parse(lines[0]?.line ?? '{}')).toMatchObject({ level: 'error', code: 'SYS-900' });
  });

  it('OPS-N-001 sends the thrown error to Sentry with its code, and only then', async () => {
    const thrown = new Error('boom');
    const failing = setup(() => Promise.reject(thrown));
    await call(failing.POST, secret);
    expect(failing.report).toHaveBeenCalledExactlyOnceWith(thrown, 'SYS-900');

    const fine = setup();
    await call(fine.POST, secret);
    await call(fine.POST, 'wrong');
    expect(fine.report).not.toHaveBeenCalled();
  });
});
