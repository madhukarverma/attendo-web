// SEC-S-029: OSV-Scanner lists known vulnerabilities in pnpm-lock.yaml; CI fails on high or
// critical ones (a CVSS score of 7.0 or more), the same bar as `pnpm audit --audit-level=high`,
// and on any known malicious package (MAL- advisories carry no score).
// Usage: node scripts/check-osv.mjs <report.json>, where the report comes from
// `osv-scanner scan source -L pnpm-lock.yaml --format json --output-file <report.json>`.
import { readFileSync } from 'node:fs';

const HIGH = 7;

/**
 * The parts of OSV-Scanner's JSON report this check reads.
 * @typedef {{ ids?: string[], max_severity?: string }} OsvGroup
 * @typedef {{ package?: { name?: string, version?: string }, groups?: OsvGroup[] }} OsvPackage
 * @typedef {{ results?: { packages?: OsvPackage[] }[] }} OsvReport
 */

/**
 * @typedef {{ package: string, version: string, ids: string[], severity: string }} Finding
 * @param {OsvReport} report the parsed OSV-Scanner JSON report
 * @returns {{ blocking: Finding[], unrated: Finding[], lower: Finding[] }}
 */
export function classify(report) {
  /** @type {{ blocking: Finding[], unrated: Finding[], lower: Finding[] }} */
  const out = { blocking: [], unrated: [], lower: [] };
  for (const result of report.results ?? []) {
    for (const entry of result.packages ?? []) {
      for (const group of entry.groups ?? []) {
        const finding = {
          package: entry.package?.name ?? '?',
          version: entry.package?.version ?? '?',
          ids: group.ids ?? [],
          severity: group.max_severity ?? '',
        };
        const score = Number.parseFloat(finding.severity);
        if (finding.ids.some((id) => id.startsWith('MAL-'))) out.blocking.push(finding);
        else if (Number.isNaN(score)) out.unrated.push(finding);
        else if (score >= HIGH) out.blocking.push(finding);
        else out.lower.push(finding);
      }
    }
  }
  return out;
}

/** @param {Finding} f */
const line = (f) =>
  `  ${f.package}@${f.version} ${f.ids.join(', ')}${f.severity ? ` (CVSS ${f.severity})` : ''}`;

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) {
    process.stderr.write('Usage: node scripts/check-osv.mjs <osv-scanner JSON report>\n');
    process.exit(2);
  }
  const report = /** @type {OsvReport} */ (JSON.parse(readFileSync(file, 'utf8')));
  const { blocking, unrated, lower } = classify(report);
  if (lower.length > 0 || unrated.length > 0) {
    process.stdout.write(
      `OSV: ${String(lower.length)} below high, ${String(unrated.length)} without a score (not blocking):\n${[...lower, ...unrated].map(line).join('\n')}\n`,
    );
  }
  if (blocking.length > 0) {
    process.stderr.write(
      `OSV: ${String(blocking.length)} high, critical or malicious findings (SEC-S-029). Update or replace the package:\n${blocking.map(line).join('\n')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write('OSV: no high or critical vulnerabilities.\n');
}
