// DS-F-001, PUB-N-003, PUB-N-008: the brand image generator's drawing and packing, without a
// browser (scripts/brand-images.mjs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { iconSvg, OG_PAGES, ogCopy, ogHtml, pngToIco } from '../brand-images.mjs';

const messages = JSON.parse(
  readFileSync(new URL('../../apps/web/messages/en.json', import.meta.url), 'utf8'),
);

describe('brand images', () => {
  test('DS-F-001 the icon is Pentose on the brand colour, rounded unless maskable', () => {
    const icon = iconSvg();
    assert.match(icon, /<rect width="512" height="512" rx="112" fill="#f2c230"\/>/u);
    assert.match(icon, /<polygon points="60,16/u);
    const maskable = iconSvg({ maskable: true });
    assert.match(maskable, /<rect width="512" height="512" fill="#f2c230"\/>/u);
    // The face fills 62% of the maskable icon, inside the central 80% safe zone.
    assert.match(maskable, /scale\(2\.645/u);
  });

  test('PUB-N-008 an .ico wraps one PNG with a correct directory entry', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const ico = pngToIco(png, 32);
    assert.deepEqual([...ico.subarray(0, 6)], [0, 0, 1, 0, 1, 0]);
    assert.equal(ico.readUInt8(6), 32);
    assert.equal(ico.readUInt16LE(12), 32);
    assert.equal(ico.readUInt32LE(14), png.length);
    assert.equal(ico.readUInt32LE(18), 22);
    assert.deepEqual(ico.subarray(22), png);
  });

  test('PUB-N-003 each public page has a share image with its own heading and line', () => {
    assert.deepEqual(OG_PAGES, ['home', 'about', 'help', 'privacy', 'terms', 'changelog']);
    assert.equal(ogCopy(messages, 'home').heading, 'Know exactly how many classes you can miss.');
    assert.equal(ogCopy(messages, 'help').heading, 'Help');
    const html = ogHtml({ heading: 'A <b> & "c"', line: 'x', fontUrl: 'data:font/woff2;base64,' });
    assert.match(html, /A &lt;b&gt; &amp; &quot;c&quot;/u);
  });
});
