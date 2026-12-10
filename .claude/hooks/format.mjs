// PostToolUse hook on Edit|Write|MultiEdit (Stage 0 TG3): runs Prettier, then `eslint --fix` (and
// Prettier again after a fix), on the one file Claude just changed. Silent when the file ends clean. Otherwise it prints only the
// problems that remain and exits 2, so Claude sees them next to the tool result.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const LINTED = /\.(js|mjs|cjs|jsx|ts|tsx|mts|cts)$/;

/** @param {string} file the folder holding `.git` above the file, or null outside a repository */
function repoRoot(file) {
  for (let dir = path.dirname(file); path.dirname(dir) !== dir; dir = path.dirname(dir)) {
    if (existsSync(path.join(dir, '.git'))) return dir;
  }
  return null;
}

/** @param {string} file @param {string} root @returns {Promise<string[]>} */
async function prettierProblems(file, root) {
  const prettier = await import('prettier');
  const ignorePath = ['.gitignore', '.prettierignore']
    .map((name) => path.join(root, name))
    .filter((p) => existsSync(p));
  const info = await prettier.getFileInfo(file, { ignorePath, resolveConfig: true });
  if (info.ignored || !info.inferredParser) return [];
  const source = readFileSync(file, 'utf8');
  const options = await prettier.resolveConfig(file, { editorconfig: true });
  try {
    const output = await prettier.format(source, { ...options, filepath: file });
    if (output !== source) writeFileSync(file, output);
    return [];
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [`prettier: ${message.split('\n')[0] ?? ''}`];
  }
}

/** @param {string} file @param {string} root @returns {Promise<string[]>} */
async function eslintProblems(file, root) {
  if (!LINTED.test(file)) return [];
  const { ESLint } = await import('eslint');
  const eslint = new ESLint({ cwd: root, fix: true, warnIgnored: false });
  if (await eslint.isPathIgnored(file)) return [];
  const results = await eslint.lintFiles([file]);
  await ESLint.outputFixes(results);
  if (results.some((result) => result.output !== undefined)) await prettierProblems(file, root);
  return results.flatMap((result) =>
    result.messages.map(
      (m) => `${m.line ?? 0}:${m.column ?? 0} ${m.ruleId ?? 'error'}: ${m.message}`,
    ),
  );
}

/**
 * @param {{ tool_input?: { file_path?: unknown } }} input
 * @returns {Promise<string | null>} the problems left in the file, or null when it is clean
 */
export async function formatEditedFile(input) {
  const file = typeof input.tool_input?.file_path === 'string' ? input.tool_input.file_path : '';
  if (!file || !existsSync(file)) return null;
  const root = repoRoot(path.resolve(file));
  if (!root || path.relative(root, file).split(path.sep).includes('node_modules')) return null;
  const problems = [...(await prettierProblems(file, root)), ...(await eslintProblems(file, root))];
  if (problems.length === 0) return null;
  const name = path.relative(root, file).split(path.sep).join('/');
  return `${name} still has ${String(problems.length)} problem(s) after prettier and eslint --fix:\n${problems.map((p) => `  ${p}`).join('\n')}`;
}

if (import.meta.main) {
  try {
    let stdin = '';
    for await (const chunk of process.stdin) stdin += String(chunk);
    const report = await formatEditedFile(JSON.parse(stdin || '{}'));
    if (report) {
      process.stderr.write(`${report}\n`);
      process.exit(2);
    }
  } catch (error) {
    // Not installed yet (no pnpm install) or a crash: say so once, never block the edit.
    process.stderr.write(
      `format hook skipped: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
