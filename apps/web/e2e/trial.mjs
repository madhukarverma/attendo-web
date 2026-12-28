// Temporary (TG11): tries the worker for emergencies once on a real deployment, in the runner's own
// Chrome. It waits with the site's worker installed until the next deployment brings the other one.
import { chromium } from '@playwright/test';

const [base] = process.argv.slice(2);
const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
if (base === undefined || secret === undefined) throw new Error('An address and the secret.');
const say = (line) => process.stdout.write(`${new Date().toISOString().slice(11, 19)} ${line}\n`);
const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ serviceWorkers: 'allow' });
// The header goes to the preview alone, once; from then on its own cookie lets the browser in.
await context.request.get(`${base}/help`, {
  headers: { 'x-vercel-protection-bypass': secret, 'x-vercel-set-bypass-cookie': 'true' },
});
const page = await context.newPage();
const state = () =>
  page.evaluate(async () => {
    const workers = await navigator.serviceWorker.getRegistrations();
    return {
      workers: workers.map(({ active, installing, waiting }) =>
        [active, waiting, installing].map((worker) => worker?.state ?? '-').join('/'),
      ),
      caches: (await globalThis.caches.keys()).length,
      answersThisPage: navigator.serviceWorker.controller !== null,
    };
  });
const until = async (done, seconds) => {
  for (let waited = 0; waited < seconds; waited += 1) {
    const now = await state();
    if (done(now)) return now;
    await page.waitForTimeout(1000);
  }
  throw new Error(`Not within ${String(seconds)} seconds: ${JSON.stringify(await state())}`);
};

const first = await page.goto(`${base}/help`);
say(`/help answered ${String(first?.status())}`);
await page.evaluate(async () => {
  await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
});
say(`the site's worker: ${JSON.stringify(await until((now) => now.answersThisPage, 60))}`);
const kept = await page.reload();
say(`/help comes from the worker: ${String(kept?.fromServiceWorker())}`);

say('waiting for the deployment with the other worker');
for (let waited = 0; ; waited += 5) {
  const script = await (await context.request.get(`${base}/sw.js`)).text();
  if (script.includes('.unregister()')) break;
  if (waited > 480) throw new Error('It never came.');
  await page.waitForTimeout(5000);
}
say(`before the next opening: ${JSON.stringify(await state())}`);
await page.goto(`${base}/about`);
say(
  `after it: ${JSON.stringify(await until(({ workers, caches }) => workers.length === 0 && caches === 0, 60))}`,
);
const next = await page.goto(`${base}/help`);
say(
  `/help comes from the worker: ${String(next?.fromServiceWorker())}, ${JSON.stringify(await state())}`,
);
await browser.close();
