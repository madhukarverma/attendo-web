// Rule 0.4.12: every path named in a CLAUDE.md map exists. Runs in CI (pnpm check:map). Spec 15.9:
// the root CLAUDE.md stays under 100 lines.
// It reads every table in every CLAUDE.md in the repository. In each row, a backticked word that
// looks like a path must exist, relative to that CLAUDE.md's folder or to a folder named in the
// row's first cell. Globs, placeholders, commands, package names and URLs are skipped.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  '.turbo',
  'coverage',
  'dist',
  'storybook-static',
]);

/** @param {string} dir @returns {string[]} every CLAUDE.md below dir, outside nested repositories */
export function findClaudeFiles(dir, top = dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  if (dir !== top && entries.some((e) => e.name === '.git')) return []; // a worktree or clone
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return SKIP_DIRS.has(entry.name) || entry.name === '.git' ? [] : findClaudeFiles(full, top);
    }
    return entry.name === 'CLAUDE.md' ? [full] : [];
  });
}

/** @param {string} word */
function looksLikePath(word) {
  if (/[\s*<>{}$|]/.test(word) || /^(@|https?:|-)/.test(word)) return false;
  return word.includes('/') || /\.[A-Za-z][A-Za-z0-9]*$/.test(word);
}

/** @param {string} cell */
const pathsIn = (cell) =>
  [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? '').filter(looksLikePath);

/**
 * @param {string} file a CLAUDE.md
 * @param {string} label how messages name the file
 * @returns {string[]} one line per missing path
 */
export function checkClaudeFile(file, label = file) {
  const folder = path.dirname(file);
  const problems = [];
  for (const [index, line] of readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    if (!line.trimStart().startsWith('|') || /^\|[\s|:-]+\|$/.test(line.trim())) continue;
    const cells = line.trim().slice(1, -1).split('|');
    const rowDirs = pathsIn(cells[0] ?? '').map((p) => {
      const full = path.join(folder, p);
      return existsSync(full) && statSync(full).isDirectory() ? full : path.dirname(full);
    });
    for (const [column, cell] of cells.entries()) {
      for (const p of pathsIn(cell)) {
        const bases = column === 0 ? [folder] : [folder, ...rowDirs];
        if (!bases.some((dir) => existsSync(path.join(dir, p)))) {
          problems.push(`${label}:${String(index + 1)}: \`${p}\` does not exist`);
        }
      }
    }
  }
  return problems;
}

export const ROOT_MAX_LINES = 99;

/**
 * Spec 15.9: the root CLAUDE.md is under 100 lines.
 * @param {string} text @returns {string[]} one line when it's too long
 */
export function checkRootLength(text) {
  const lines = text.replace(/\n$/, '').split(/\r?\n/).length;
  return lines > ROOT_MAX_LINES
    ? [
        `CLAUDE.md: ${String(lines)} lines; spec 15.9 keeps it under 100. Move detail to a folder's own CLAUDE.md`,
      ]
    : [];
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  const files = findClaudeFiles(root);
  const problems = files.flatMap((file) =>
    checkClaudeFile(file, path.relative(root, file).split(path.sep).join('/')),
  );
  problems.push(...checkRootLength(readFileSync(path.join(root, 'CLAUDE.md'), 'utf8')));
  if (problems.length > 0) {
    process.stderr.write(
      `CLAUDE.md check failed (rule 0.4.12, spec 15.9). Fix the path, the map or the length:\n${problems.join('\n')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write(
    `CLAUDE.md maps: ${String(files.length)} file(s) checked, every path exists.\n`,
  );
}
