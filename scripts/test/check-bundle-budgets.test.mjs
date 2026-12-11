// Proves the bundle budget gate (PERF-N-003, public pages at 150 KB by the Owner's choice, ADR-0026).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { BUDGETS, checkBudgets, isAppRoute } from '../check-bundle-budgets.mjs';

const KB = 1024;
/** @param {Record<string, number>} sizes chunk to KB */
const sizer = (sizes) => (/** @type {string} */ chunk) => (sizes[chunk] ?? 0) * KB;

describe('PERF-N-003 bundle budgets', () => {
  test('PERF-N-003 the budgets are 150 KB public, 220 KB app shell, 60 KB per extra route', () => {
    assert.deepEqual(BUDGETS, { public: 150 * KB, appShell: 220 * KB, extraRoute: 60 * KB });
  });

  test('PERF-N-003 /app and /console pages are app routes; the rest are public', () => {
    assert.ok(isAppRoute('/app'));
    assert.ok(isAppRoute('/app/classes/[subjectId]'));
    assert.ok(isAppRoute('/console'));
    assert.ok(!isAppRoute('/'));
    assert.ok(!isAppRoute('/apps'));
    assert.ok(!isAppRoute('/sign-in'));
  });

  test('PERF-N-003 routes inside every budget pass', () => {
    const stats = [
      { route: '/', firstLoadChunkPaths: ['framework.js', 'main.js'] },
      { route: '/app', firstLoadChunkPaths: ['framework.js', 'main.js', 'shell.js'] },
      {
        route: '/app/stats',
        firstLoadChunkPaths: ['framework.js', 'main.js', 'shell.js', 'stats.js'],
      },
    ];
    const { rows, problems } = checkBudgets(
      stats,
      sizer({ 'framework.js': 70, 'main.js': 67, 'shell.js': 40, 'stats.js': 43 }),
    );
    assert.deepEqual(problems, []);
    assert.deepEqual(rows, [
      { route: '/', total: 137 * KB, extra: null },
      { route: '/app', total: 177 * KB, extra: 0 },
      { route: '/app/stats', total: 220 * KB, extra: 43 * KB },
    ]);
  });

  test('PERF-N-003 a public page over 150 KB fails', () => {
    const { problems } = checkBudgets(
      [{ route: '/about', firstLoadChunkPaths: ['framework.js', 'blob.js'] }],
      sizer({ 'framework.js': 137, 'blob.js': 14 }),
    );
    assert.deepEqual(problems, ['/about: 151.0 KB first load, public budget 150.0 KB']);
  });

  test('PERF-N-003 an app page over 220 KB, or 60 KB beyond the shell, fails', () => {
    const stats = [
      { route: '/app', firstLoadChunkPaths: ['base.js'] },
      { route: '/app/focus', firstLoadChunkPaths: ['base.js', 'timer.js'] },
      { route: '/console', firstLoadChunkPaths: ['base.js', 'admin.js'] },
    ];
    const { problems } = checkBudgets(
      stats,
      sizer({ 'base.js': 150, 'timer.js': 61, 'admin.js': 59 + 21 }),
    );
    assert.deepEqual(problems, [
      '/app/focus: 61.0 KB beyond the shell, route budget 60.0 KB',
      '/console: 230.0 KB first load, app shell budget 220.0 KB',
      '/console: 80.0 KB beyond the shell, route budget 60.0 KB',
    ]);
  });

  test('PERF-N-003 app routes without stats for /app fail rather than pass unchecked', () => {
    const { problems } = checkBudgets(
      [{ route: '/app/tasks', firstLoadChunkPaths: ['a.js'] }],
      sizer({ 'a.js': 10 }),
    );
    assert.deepEqual(problems, ['No stats for /app, so the app shell is unknown.']);
  });
});
