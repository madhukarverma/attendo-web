// Proves the public-env leak check (SEC-S-001): every server-only name gets a unique marker that
// passes the env schema, and a marker anywhere the browser can download is reported.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { parseServerEnv } from '../../apps/web/src/lib/env-schema.ts';
import {
  browserFiles,
  dummyValues,
  findLeaks,
  serverOnlyNames,
} from '../check-public-env-leak.mjs';

const envExample = readFileSync(
  path.join(import.meta.dirname, '../../apps/web/.env.example'),
  'utf8',
);

describe('SEC-S-001 public-env leak check', () => {
  test('SEC-S-001 only names without NEXT_PUBLIC_ are server-only; comments are skipped', () => {
    assert.deepEqual(
      serverOnlyNames(
        '# CRON_SECRET= in a comment\nNEXT_PUBLIC_SITE_URL=\nCRON_SECRET=\r\nSMTP_PORT=\n',
      ),
      ['CRON_SECRET', 'SMTP_PORT'],
    );
  });

  test('SEC-S-001 every server-only name in .env.example gets a value the env schema accepts', () => {
    const names = serverOnlyNames(envExample);
    assert.ok(names.includes('SUPABASE_SERVICE_ROLE_KEY'));
    assert.ok(names.every((n) => !n.startsWith('NEXT_PUBLIC_')));
    const { values } = dummyValues(names, 'abc123');
    assert.deepEqual(Object.keys(values).sort(), [...names].sort());
    /** @type {string[]} */
    const warnings = [];
    parseServerEnv(values, (message) => warnings.push(message));
    assert.deepEqual(warnings, []);
  });

  test('SEC-S-001 each marker is unique and sits in its own value only', () => {
    const { values, markers } = dummyValues(serverOnlyNames(envExample), 'abc123');
    const all = Object.values(markers);
    assert.equal(new Set(all).size, all.length);
    for (const [name, marker] of Object.entries(markers)) {
      const holders = Object.entries(values).filter(([, v]) => v.includes(marker));
      assert.deepEqual(
        holders.map(([n]) => n),
        [name],
      );
    }
    assert.equal(markers.SMTP_PORT, undefined, 'a port number cannot carry a marker');
  });

  describe('SEC-S-001 searching the build', () => {
    /** @type {string} */
    let web;
    before(() => {
      web = mkdtempSync(path.join(os.tmpdir(), 'attendo-leak-'));
      for (const dir of ['static/chunks', 'server/app/about', 'server/chunks'])
        mkdirSync(path.join(web, '.next', dir), { recursive: true });
      mkdirSync(path.join(web, 'public'));
      writeFileSync(path.join(web, 'public/sw.js'), 'fetch("leakAx4")');
      writeFileSync(path.join(web, '.next/static/chunks/main.js'), 'console.log("leakAx1")');
      writeFileSync(path.join(web, '.next/server/app/about.html'), '<p>leakAx2</p>');
      writeFileSync(path.join(web, '.next/server/app/about/page.rsc'), 'nothing here');
      // Server code reads secrets at run time; it never reaches the browser, so it isn't searched.
      writeFileSync(path.join(web, '.next/server/chunks/route.js'), 'leakAx3');
    });
    after(() => rmSync(web, { recursive: true, force: true }));

    test('SEC-S-001 the worker, chunks and pre-rendered pages are searched, server code is not', () => {
      const files = browserFiles(web).map((f) => path.relative(web, f));
      assert.deepEqual(files.sort(), [
        '.next/server/app/about.html',
        '.next/server/app/about/page.rsc',
        '.next/static/chunks/main.js',
        'public/sw.js',
      ]);
    });

    test('SEC-S-001 a marker in a browser file is reported with its name and file', () => {
      const markers = {
        CRON_SECRET: 'leakAx1',
        TURNSTILE_SECRET_KEY: 'leakAx2',
        SMTP_PASS: 'leakAx3',
        VAPID_PRIVATE_KEY: 'leakAx4',
      };
      assert.deepEqual(findLeaks(browserFiles(web), markers, web).sort(), [
        'CRON_SECRET in .next/static/chunks/main.js',
        'TURNSTILE_SECRET_KEY in .next/server/app/about.html',
        'VAPID_PRIVATE_KEY in public/sw.js',
      ]);
      assert.deepEqual(findLeaks(browserFiles(web), { SMTP_PASS: 'leakAx3' }, web), []);
    });
  });
});
