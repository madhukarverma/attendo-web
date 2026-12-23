// Temporary (this pull request only): what the main thread did in the longest tasks of each traced
// /app load on the CI machine.
import { readdirSync, readFileSync } from 'node:fs';

for (const f of readdirSync('.')
  .filter((n) => n.endsWith('.trace.json'))
  .sort()) {
  const { traceEvents: ev } = JSON.parse(readFileSync(f, 'utf8'));
  const start = ev
    .filter(
      (e) => e.name === 'navigationStart' && /:3100/.test(e.args?.data?.documentLoaderURL ?? ''),
    )
    .at(-1);
  const { pid, tid, ts: t0 } = start;
  const ms = (t) => ((t - t0) / 1000).toFixed(0);
  const fcp = ev.find((e) => e.name === 'firstContentfulPaint' && e.pid === pid && e.ts > t0);
  const walks = ev
    .filter(
      (e) =>
        e.name === 'V8.GC_HEAP_ENSURE_SWEEPING_COMPLETED' &&
        e.args?.value?.sweeping_reason === 'heap object iterator' &&
        e.pid === pid,
    )
    .map((e) => e.ts);
  const first = ev
    .filter((e) => e.pid === pid && e.ts > 0 && e.ph !== 'M')
    .reduce((a, e) => Math.min(a, e.ts), Infinity);
  process.stdout.write(
    `\n${f} pid ${pid} first event ${ms(first)} fcp ${fcp ? ms(fcp.ts) : '?'} heap walks ${walks.length ? `${walks.length} from ${ms(Math.min(...walks))} to ${ms(Math.max(...walks))}` : 'none'}\n`,
  );
  const mine = ev.filter((e) => e.pid === pid && e.tid === tid && e.ts >= t0 - 200000);
  const tasks = mine
    .filter((e) => e.ph === 'X' && e.name.endsWith('RunTask') && e.dur > 15000)
    .sort((a, b) => b.dur - a.dur)
    .slice(0, 6);
  for (const t of tasks) {
    const sum = {};
    for (const e of mine) {
      if (e === t || e.ts < t.ts || e.ts > t.ts + t.dur) continue;
      const s = (sum[e.name] ??= [0, 0]);
      s[0] += (e.dur ?? 0) / 1000;
      s[1] += 1;
    }
    const top = Object.entries(sum)
      .sort((a, b) => b[1][0] - a[1][0])
      .slice(0, 9)
      .map(([k, [d, n]]) => `${k} ${d.toFixed(1)}x${n}`)
      .join(', ');
    process.stdout.write(
      `  ${ms(t.ts)} +${(t.dur / 1000).toFixed(1)} cpu ${((t.tdur ?? 0) / 1000).toFixed(1)}: ${top}\n`,
    );
  }
}
