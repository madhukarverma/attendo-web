// Prints the progress bars for /status from docs/stages/STATUS.md (Stage 0 plan, TG4).
// Usage: node .claude/skills/status/progress.mjs [path/to/STATUS.md]
// Exits 1 with a one-line reason when STATUS.md has lost a section the bars need.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BAR_WIDTH = 16;
const NAME_WIDTH = 24;
// Labels are padded so every bar starts in the same column.
const LABEL_WIDTH = 10 + NAME_WIDTH + 2;
const WRAP_AT = 100;

/**
 * @typedef {{ number: number, name: string, state: string }} Stage
 * @typedef {{ done: boolean, id: string, title: string }} TaskGroup
 * @typedef {{
 *   lastUpdated: string,
 *   stages: Stage[],
 *   taskGroups: Map<number, TaskGroup[]>,
 *   nextAction: string,
 *   openIssues: number,
 *   ownerSteps: number,
 * }} Status
 */

/** Splits the file into `## ` sections: heading text to body lines. */
function sections(lines) {
  /** @type {Map<string, string[]>} */
  const found = new Map();
  let current = '';
  for (const line of lines) {
    const heading = /^## (.+)$/.exec(line);
    if (heading?.[1] !== undefined) {
      current = heading[1].trim();
      found.set(current, []);
    } else if (current !== '') {
      found.get(current)?.push(line);
    }
  }
  return found;
}

/** Top-level bullets in a section, ignoring "None" placeholders. */
function countBullets(lines = []) {
  return lines.filter((line) => /^- /.test(line) && !/^- none\.?$/i.test(line.trim())).length;
}

/**
 * @param {string} markdown the contents of STATUS.md
 * @returns {Status}
 */
export function parseStatus(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const parts = sections(lines);

  const stageRows = (parts.get('Stages') ?? [])
    .map((line) => /^\|\s*(\d+)\s*\|([^|]+)\|([^|]+)\|\s*$/.exec(line))
    .filter((match) => match !== null);
  if (stageRows.length === 0) {
    throw new Error('STATUS.md has no "## Stages" table with | Stage | Name | State | rows');
  }
  const stages = stageRows.map((match) => ({
    number: Number(match[1]),
    name: (match[2] ?? '').trim(),
    state: (match[3] ?? '').trim(),
  }));

  /** @type {Map<number, TaskGroup[]>} */
  const taskGroups = new Map();
  for (const [heading, body] of parts) {
    const stage = /^Stage (\d+) task groups$/.exec(heading);
    if (stage === null) continue;
    const groups = body
      .map((line) => /^- \[([ xX])\] (\S+)\s+(.*)$/.exec(line))
      .filter((match) => match !== null)
      .map((match) => ({
        done: match[1] !== ' ',
        id: match[2] ?? '',
        // Drop the branch name: "`chore/x`: title" becomes "title".
        title: (match[3] ?? '').replace(/^`[^`]*`:\s*/, '').trim(),
      }));
    taskGroups.set(Number(stage[1]), groups);
  }

  const nextAction = (parts.get('Next action') ?? [])
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .join(' ');
  if (nextAction === '') {
    throw new Error('STATUS.md has no text under "## Next action"');
  }

  return {
    lastUpdated: /^Last updated: (.+)$/m.exec(markdown)?.[1]?.trim() ?? 'unknown',
    stages,
    taskGroups,
    nextAction,
    openIssues: countBullets(parts.get('Open issues')),
    ownerSteps: countBullets(parts.get('Owner steps coming up')),
  };
}

/** A stage is complete once the Owner has accepted it (spec 0.2, 15.1). */
export function isComplete(stage) {
  return /^(accepted|done)\b/i.test(stage.state);
}

/**
 * A text progress bar. A started item never shows empty and an unfinished one never shows full.
 * @param {number} done
 * @param {number} total
 * @param {number} [width]
 */
export function bar(done, total, width = BAR_WIDTH) {
  let filled = total > 0 ? Math.round((done / total) * width) : 0;
  if (done > 0) filled = Math.max(filled, 1);
  if (done < total) filled = Math.min(filled, width - 1);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

/** Whole percent, rounded down so 100% means finished. */
function percent(done, total) {
  const value = total > 0 ? Math.floor((done / total) * 100) : 0;
  return `${String(value).padStart(3)}%`;
}

function fit(text, width) {
  return text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width);
}

function wrap(text, indent, width = WRAP_AT) {
  const out = [];
  let line = indent;
  for (const word of text.split(/\s+/)) {
    if (line.length > indent.length && line.length + 1 + word.length > width) {
      out.push(line);
      line = indent;
    }
    line += line.length > indent.length ? ` ${word}` : word;
  }
  out.push(line);
  return out;
}

/**
 * @param {Status} status
 * @returns {string}
 */
export function renderStatus(status) {
  const { stages, taskGroups } = status;
  const accepted = stages.filter(isComplete).length;
  const out = [
    `Attendo Web status (STATUS.md, last updated ${status.lastUpdated})`,
    '',
    `${'Stages accepted'.padEnd(LABEL_WIDTH)}${bar(accepted, stages.length)} ${accepted}/${stages.length}`,
    '',
  ];

  for (const stage of stages) {
    const groups = taskGroups.get(stage.number) ?? [];
    const groupsDone = groups.filter((group) => group.done).length;
    const [done, total] = isComplete(stage)
      ? [1, 1]
      : groups.length > 0
        ? [groupsDone, groups.length]
        : [0, 1];
    const label = `Stage ${String(stage.number).padStart(2)}  ${fit(stage.name, NAME_WIDTH)}  `;
    out.push(`${label}${bar(done, total)} ${percent(done, total)}  ${stage.state}`);
  }

  const current = stages.find((stage) => !isComplete(stage));
  const groups = current === undefined ? [] : (taskGroups.get(current.number) ?? []);
  if (current !== undefined && groups.length > 0) {
    const groupsDone = groups.filter((group) => group.done).length;
    const next = groups.find((group) => !group.done);
    const label = `Stage ${current.number} task groups`.padEnd(LABEL_WIDTH);
    out.push('', `${label}${bar(groupsDone, groups.length)} ${groupsDone}/${groups.length} done`);
    const idWidth = Math.max(...groups.map((group) => group.id.length));
    for (const group of groups) {
      const mark = group.done ? '[x]' : '[ ]';
      const pointer = group === next ? '  <- next' : '';
      out.push(`  ${mark} ${group.id.padEnd(idWidth)}  ${group.title}${pointer}`);
    }
  }

  out.push('', 'Next action', ...wrap(status.nextAction, '  '));
  out.push(
    '',
    `Owner steps coming up: ${status.ownerSteps}. Open issues: ${status.openIssues}.` +
      ' Details in docs/stages/STATUS.md.',
  );
  return out.join('\n');
}

if (import.meta.main) {
  const file =
    process.argv[2] === undefined
      ? fileURLToPath(new URL('../../../docs/stages/STATUS.md', import.meta.url))
      : path.resolve(process.argv[2]);
  try {
    process.stdout.write(`${renderStatus(parseStatus(readFileSync(file, 'utf8')))}\n`);
  } catch (error) {
    process.stderr.write(`status: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
