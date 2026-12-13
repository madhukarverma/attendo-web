// Draws the brand images (spec 9.7 DS-F-001, PUB-N-003, PUB-N-008) with Playwright's Chromium, and
// writes them where Next.js and the manifest expect them:
//   apps/web/src/app/icon.svg, favicon.ico (32 px), apple-icon.png (180 px);
//   apps/web/public/icons/icon-192.png, icon-512.png, icon-512-maskable.png;
//   apps/web/public/og/<page>.png, 1200 by 630, one per public page.
// Run it after changing a page's title or the icon:
//   node scripts/brand-images.mjs --font <Bricolage Grotesque 800 .woff2>
// The font is the display face (9.3); it isn't committed, so pass a copy from Google Fonts.
// If the Owner supplies a logo later, it replaces the icon files only (9.7).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Light-theme tokens as sRGB (images can't read CSS variables); the test checks tokens.css. */
export const COLORS = { ink: '#131b29', brand: '#f9cc21', paper: '#f8fafd', line: '#d2d8df' };

/** The public pages with a share image, matching apps/web/src/features/public-site/pages.ts. */
export const OG_PAGES = ['home', 'about', 'help', 'privacy', 'terms', 'changelog'];

/** Pentose's face (9.7) on the brand colour: rounded square, or full bleed for maskable. */
export function iconSvg({ maskable = false } = {}) {
  const { ink, brand } = COLORS;
  // The maskable icon keeps the face inside the central 80% (radius 40% of the size).
  const scale = maskable ? 0.62 : 0.8;
  const offset = (512 - 512 * scale) / 2;
  const square = maskable
    ? `<rect width="512" height="512" fill="${brand}"/>`
    : `<rect width="512" height="512" rx="112" fill="${brand}"/>`;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">',
    square,
    `<g transform="translate(${String(offset)} ${String(offset)}) scale(${String(scale * (512 / 120))})" fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">`,
    '<polygon points="60,16 101.8,46.4 85.9,95.6 34.1,95.6 18.2,46.4" stroke-width="6"/>',
    '<path d="M50 51v10M70 51v10" stroke-width="6"/>',
    '<path d="M48 70Q60 81 72 70" stroke-width="6"/>',
    '</g>',
    '</svg>',
  ].join('');
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** One share image as a page: the wordmark, the page's heading, its line, and the face. */
export function ogHtml({ heading, line, fontUrl }) {
  const { ink, brand, paper, line: dots } = COLORS;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Display; src: url("${fontUrl}") format("woff2"); font-weight: 800; }
html, body { margin: 0; width: 1200px; height: 630px; }
body { background: ${paper}; color: ${ink}; font-family: Display, sans-serif; position: relative;
  background-image: radial-gradient(circle, ${dots} 2px, transparent 2.2px); background-size: 24px 24px; }
.card { position: absolute; inset: 48px; background: ${paper}; border: 6px solid ${ink};
  border-radius: 40px; box-shadow: 0 10px 0 0 ${ink}; padding: 56px 64px; box-sizing: border-box;
  display: flex; flex-direction: column; justify-content: space-between; }
.mark { font-size: 44px; letter-spacing: -0.03em; }
h1 { font-size: 72px; line-height: 1.02; letter-spacing: -0.03em; margin: 0; max-width: 820px; }
p { font-family: system-ui, sans-serif; font-size: 28px; line-height: 1.35; margin: 20px 0 0;
  max-width: 780px; font-weight: 500; color: ${ink}; }
.face { position: absolute; right: 64px; top: 56px; width: 150px; height: 150px; }
.bar { position: absolute; left: 0; right: 0; bottom: 0; height: 18px; background: ${brand};
  border-radius: 0 0 34px 34px; }
</style></head><body><div class="card">
<div class="mark">attendo</div>
<div><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(line)}</p></div>
<img class="face" alt="" src="data:image/svg+xml;base64,${Buffer.from(iconSvg()).toString('base64')}">
<div class="bar"></div>
</div></body></html>`;
}

/** An .ico holding one PNG image (Windows Vista on and every browser read PNG inside ICO). */
export function pngToIco(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(header.length + entry.length, 12);
  return Buffer.concat([header, entry, png]);
}

/** Each page's heading and line on its image, from en.json. */
export function ogCopy(messages, key) {
  const page = messages.publicSite[key];
  const heading = key === 'home' ? page.hero.title : page.title;
  return { heading, line: page.description };
}

async function main() {
  const fontIndex = process.argv.indexOf('--font');
  const font = fontIndex === -1 ? undefined : process.argv[fontIndex + 1];
  if (!font) {
    process.stderr.write('Usage: node scripts/brand-images.mjs --font <bricolage-800.woff2>\n');
    process.exit(2);
  }
  // As a data URL: a page set from a string can't load file: addresses.
  const fontUrl = `data:font/woff2;base64,${readFileSync(path.resolve(font)).toString('base64')}`;
  const web = path.join(root, 'apps/web');
  const messages = JSON.parse(readFileSync(path.join(web, 'messages/en.json'), 'utf8'));
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
  });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const out = (...parts) => {
    const file = path.join(web, ...parts);
    mkdirSync(path.dirname(file), { recursive: true });
    return file;
  };
  async function iconPng(size, maskable) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<html><body style="margin:0"><img style="display:block" width="${String(size)}" height="${String(size)}" src="data:image/svg+xml;base64,${Buffer.from(iconSvg({ maskable })).toString('base64')}"></body></html>`,
    );
    return page.screenshot({ omitBackground: !maskable });
  }
  writeFileSync(out('src/app/icon.svg'), `${iconSvg()}\n`);
  writeFileSync(out('src/app/favicon.ico'), pngToIco(await iconPng(32, false), 32));
  writeFileSync(out('src/app/apple-icon.png'), await iconPng(180, true));
  writeFileSync(out('public/icons/icon-192.png'), await iconPng(192, false));
  writeFileSync(out('public/icons/icon-512.png'), await iconPng(512, false));
  writeFileSync(out('public/icons/icon-512-maskable.png'), await iconPng(512, true));
  await page.setViewportSize({ width: 1200, height: 630 });
  for (const key of OG_PAGES) {
    await page.setContent(ogHtml({ ...ogCopy(messages, key), fontUrl }));
    // Runs in the page, where `document` exists.
    const loaded = await page.evaluate(
      'document.fonts.ready.then(() => document.fonts.check("800 72px Display"))',
    );
    if (loaded !== true) throw new Error('The display face did not load');
    writeFileSync(out(`public/og/${key}.png`), await page.screenshot());
  }
  await browser.close();
  process.stdout.write(`Brand images written (${String(OG_PAGES.length)} share images).\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
