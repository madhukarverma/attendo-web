// Proves the Lighthouse summary (PERF-N-002, spec 14.1) that the preview check and the nightly job
// print.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { describeItem, failingAudits, measured, summarise } from '../lighthouse-failures.mjs';

const CSP_ERROR = "Loading the script 'https://vercel.live/feedback.js' violates the policy.";

/** A report for `/` with best practices at 0.92: one console error, one passing audit. */
function report(overrides = {}) {
  return {
    finalDisplayedUrl: 'https://attendo-abc-team.vercel.app/',
    environment: { benchmarkIndex: 1482.5 },
    configSettings: { extraHeaders: { 'x-vercel-protection-bypass': 'never-printed' } },
    categories: {
      performance: { score: 1, auditRefs: [] },
      'best-practices': {
        score: 0.92,
        auditRefs: [
          { id: 'errors-in-console', weight: 1 },
          { id: 'doctype', weight: 1 },
          { id: 'js-libraries', weight: 0 },
        ],
      },
    },
    audits: {
      'errors-in-console': {
        id: 'errors-in-console',
        title: 'Browser errors were logged to the console',
        score: 0,
        details: { items: [{ source: 'security', description: CSP_ERROR, extra: 'dropped' }] },
      },
      doctype: { id: 'doctype', title: 'Page has the HTML doctype', score: 1 },
      'js-libraries': { id: 'js-libraries', title: 'Detected JavaScript libraries', score: 0 },
      'total-blocking-time': {
        id: 'total-blocking-time',
        title: 'Total Blocking Time',
        score: 1,
        numericValue: 61.4,
      },
    },
    ...overrides,
  };
}

describe('PERF-N-002 Lighthouse failure summary', () => {
  test('PERF-N-002 names the category, the failed weighted audit and its item', () => {
    assert.deepEqual(failingAudits(report()), [
      '/ best-practices 0.92',
      '  errors-in-console (Browser errors were logged to the console)',
      `    ${JSON.stringify({ source: 'security', description: CSP_ERROR })}`,
    ]);
  });

  test('PERF-N-002 adds the explanation, and skips passing, unweighted and unscored audits', () => {
    const lines = failingAudits(
      report({
        categories: {
          seo: {
            score: 0.88,
            auditRefs: [
              { id: 'robots-txt', weight: 1 },
              { id: 'structured-data', weight: 0 },
              { id: 'hreflang', weight: 1 },
            ],
          },
        },
        audits: {
          'robots-txt': {
            id: 'robots-txt',
            title: 'robots.txt is not valid',
            score: 0,
            explanation: 'Fetch of robots.txt failed',
          },
          'structured-data': { id: 'structured-data', title: 'Structured data', score: 0 },
          hreflang: { id: 'hreflang', title: 'Has a valid hreflang', score: null },
        },
      }),
    );
    assert.deepEqual(lines, [
      '/ seo 0.88',
      '  robots-txt (robots.txt is not valid): Fetch of robots.txt failed',
    ]);
  });

  test('PERF-N-002 never prints the report settings, so the bypass header stays out', () => {
    assert.ok(!failingAudits(report()).join('\n').includes('never-printed'));
  });

  test('PERF-N-002 keeps an item to its telling fields: node snippet and sub-item URLs', () => {
    assert.equal(
      describeItem({
        node: { snippet: '<a href="#">', path: '1,HTML' },
        subItems: { items: [{ url: 'https://vercel.live/a.js' }, {}] },
      }),
      JSON.stringify({ node: '<a href="#">', urls: ['https://vercel.live/a.js'] }),
    );
  });

  test('PERF-N-002 gives the speed that a run measured, of the page and of the machine', () => {
    assert.deepEqual(measured(report()), ['/ performance 1: blocked 61 ms, benchmark index 1483']);
    const slow = report();
    slow.audits['long-tasks'] = {
      id: 'long-tasks',
      title: 'Avoid long main-thread tasks',
      score: null,
      details: {
        items: [
          { url: 'https://attendo-abc-team.vercel.app/a.js', duration: 111.4 },
          { url: 'Unattributable', duration: 57.2 },
        ],
      },
    };
    assert.deepEqual(measured(slow), [
      '/ performance 1: blocked 61 ms (longest task 111 ms, https://attendo-abc-team.vercel.app/a.js), benchmark index 1483',
    ]);
  });

  test('PERF-N-002 names every run, and a failure that repeats once', () => {
    const folder = mkdtempSync(join(tmpdir(), 'lhci-'));
    try {
      writeFileSync(join(folder, 'lhr-1.json'), JSON.stringify(report()));
      writeFileSync(join(folder, 'lhr-2.json'), JSON.stringify(report()));
      writeFileSync(join(folder, 'lhr-1.html'), '<!doctype html>');
      writeFileSync(join(folder, 'manifest.json'), '[]');
      assert.deepEqual(summarise(folder), [
        ...measured(report()),
        ...measured(report()),
        failingAudits(report()).join('\n'),
      ]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  test('PERF-N-002 gives the reason when Lighthouse could not load the page', () => {
    const failed = report({
      runtimeError: { code: 'ERRORED_DOCUMENT_REQUEST', message: 'Status code: 401' },
    });
    for (const category of Object.values(failed.categories)) category.score = null;
    assert.deepEqual(failingAudits(failed), ['/ ERRORED_DOCUMENT_REQUEST: Status code: 401']);
    assert.deepEqual(measured(failed), []);
  });

  test('PERF-N-002 names a category without a score', () => {
    const unscored = report();
    unscored.categories['best-practices'].score = null;
    assert.deepEqual(failingAudits(unscored), ['/ best-practices has no score']);
  });

  test('PERF-N-002 names an unreadable report without printing its text', () => {
    const folder = mkdtempSync(join(tmpdir(), 'lhci-'));
    try {
      writeFileSync(join(folder, 'lhr-1.json'), '{"secret": "never-printed"');
      assert.deepEqual(summarise(folder), ['lhr-1.json is not a readable report']);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  test('PERF-N-002 prints nothing when every category scores 1', () => {
    const passing = report();
    passing.categories['best-practices'].score = 1;
    assert.deepEqual(failingAudits(passing), []);
  });
});
