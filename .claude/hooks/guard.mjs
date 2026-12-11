// PreToolUse guard (Stage 0 TG3). Blocks, with exit code 2 and a note on what to do instead:
// - a Read of the spec or the curriculum CSV without offset and limit (CLAUDE.md "Finding things");
// - a shell command that prints either file whole;
// - writes to .env files other than .env.example (rule 0.4.1);
// - edits to a migration that already exists on origin/main (rule 0.4.6).
// It is a guardrail for the Agent, not a security boundary: anything it can't parse is allowed.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const BIG_FILES = {
  'attendo_web_spec.md': {
    name: 'docs/ATTENDO_WEB_SPEC.md (about 41k tokens)',
    instead:
      "List its headings with `grep -n '^#' docs/ATTENDO_WEB_SPEC.md`, then read only the section you need (Read with offset and limit, or sed -n 'A,Bp').",
  },
  'nitt_mca_curriculum.csv': {
    name: 'seed/nitt_mca_curriculum.csv (about 37k tokens)',
    instead:
      "Search it by course code, for example `grep -n '^CA711' seed/nitt_mca_curriculum.csv`, then Read with offset and limit if you need the rows around a match.",
  },
};

const ENV_NOTE =
  'Blocked: .env files hold secrets and the Agent never writes them (rule 0.4.1, spec 20.1). Only .env.example changes, with names and empty values. Tell the Owner the variable name and where it goes; they enter the value.';

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);

/** @param {string} p */
const slashes = (p) => p.replaceAll('\\', '/');
/** @param {string} p */
const base = (p) => (slashes(p).split('/').pop() ?? '').toLowerCase();

/** @param {string} word @returns {keyof typeof BIG_FILES | undefined} */
function bigFileIn(word) {
  const w = slashes(word).toLowerCase();
  return /** @type {(keyof typeof BIG_FILES)[]} */ (Object.keys(BIG_FILES)).find(
    (name) => w === name || w.endsWith(`/${name}`) || w.endsWith(`:${name}`),
  );
}

/** @param {string} p */
const isEnvFile = (p) => /^\.env($|\.)/.test(base(p)) && base(p) !== '.env.example';

/**
 * Splits a shell command into pipelines of simple commands. Handles quotes, the operators
 * `| |& || && ; &`, newlines, parentheses and redirections. Backslash escapes only a quote,
 * space or operator character, so Windows paths survive.
 * @param {string} command
 * @returns {{ words: string[], redirects: { op: string, target: string }[] }[][]}
 */
function parseShell(command) {
  /** @type {{ words: string[], redirects: { op: string, target: string }[] }[][]} */
  const pipelines = [];
  let pipeline = [{ words: /** @type {string[]} */ ([]), redirects: [] }];
  let word = '';
  let inWord = false;
  /** @type {string | null} */
  let pendingRedirect = null;
  const cmd = () => /** @type {(typeof pipeline)[number]} */ (pipeline.at(-1));
  const endWord = () => {
    if (!inWord) return;
    if (pendingRedirect) cmd().redirects.push({ op: pendingRedirect, target: word });
    else cmd().words.push(word);
    pendingRedirect = null;
    word = '';
    inWord = false;
  };
  const endPipeline = () => {
    endWord();
    pipelines.push(pipeline.filter((c) => c.words.length > 0 || c.redirects.length > 0));
    pipeline = [{ words: [], redirects: [] }];
  };
  for (let i = 0; i < command.length; i += 1) {
    const ch = /** @type {string} */ (command[i]);
    const next = command[i + 1] ?? '';
    if (ch === "'") {
      const end = command.indexOf("'", i + 1);
      word += command.slice(i + 1, end === -1 ? undefined : end);
      inWord = true;
      i = end === -1 ? command.length : end;
    } else if (ch === '"') {
      inWord = true;
      for (i += 1; i < command.length && command[i] !== '"'; i += 1) {
        if (command[i] === '\\' && /["\\$`]/.test(command[i + 1] ?? '')) i += 1;
        word += command[i];
      }
    } else if (ch === '\\' && /[\s"'|&;<>()\\]/.test(next)) {
      word += next;
      inWord = true;
      i += 1;
    } else if (ch === '|' && next !== '|') {
      endWord();
      pipeline.push({ words: [], redirects: [] });
      if (next === '&') i += 1;
    } else if (ch === '\n' || ch === ';' || ch === '(' || ch === ')' || ch === '&' || ch === '|') {
      if (ch === '&' && next === '>') {
        endWord();
        pendingRedirect = command[i + 2] === '>' ? '>>' : '>';
        i += pendingRedirect.length;
        continue;
      }
      endPipeline();
      if ((ch === '&' && next === '&') || (ch === '|' && next === '|')) i += 1;
    } else if (ch === '>' || ch === '<') {
      const fd = inWord && /^\d$/.test(word) ? word : '';
      if (fd) {
        word = '';
        inWord = false;
      } else endWord();
      let op = ch;
      if (next === '>' || next === '|') {
        op += next;
        i += 1;
      }
      if (command[i + 1] === '&') {
        i += 1; // 2>&1 and >&2 duplicate a stream; the target is a descriptor
        while (/\d|-/.test(command[i + 1] ?? '')) i += 1;
        continue;
      }
      pendingRedirect = fd && fd !== '1' ? `${fd}${op}` : op;
    } else if (/\s/.test(ch)) {
      endWord();
    } else {
      word += ch;
      inWord = true;
    }
  }
  endPipeline();
  return pipelines.filter((p) => p.length > 0);
}

const WRAPPERS = new Set(['sudo', 'command', 'builtin', 'time', 'nice', 'nohup', 'exec', 'env']);
const PRINTERS = new Set(
  'cat tac nl less more most bat batcat type gc get-content od xxd hexdump strings pr fold expand unexpand rev sort uniq column iconv'.split(
    ' ',
  ),
);
const GREPS = new Set('grep egrep fgrep rg ag select-string sls findstr'.split(' '));
const COUNTERS = new Set(
  'wc md5sum sha1sum sha256sum shasum cksum b2sum measure-object measure'.split(' '),
);
const MATCH_ALL = new Set(['', '.', '^', '$', '.*', '^.*', '.*$', '^.*$']);

/** @param {string[]} words */
function programOf(words) {
  let i = 0;
  while (i < words.length) {
    const w = /** @type {string} */ (words[i]);
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) || WRAPPERS.has(base(w))) i += 1;
    else if (base(w) === 'timeout') i += 2;
    else break;
  }
  const program = base(words[i] ?? '').replace(/\.exe$/, '');
  return { program, args: words.slice(i + 1) };
}

/** @param {string[]} args @param {RegExp} re */
const has = (args, re) => args.some((a) => re.test(a));

/**
 * The text after an option such as `-e x`, `-ex` or `--expression=x`, else the first operand.
 * @param {string[]} args @param {string} short @param {string} long @param {string} takesValue
 */
function scriptOf(args, short, long, takesValue) {
  for (let i = 0; short && i < args.length; i += 1) {
    const a = /** @type {string} */ (args[i]);
    if (a === `-${short}` || a === `--${long}`) return args[i + 1] ?? '';
    if (a.startsWith(`--${long}=`)) return a.slice(long.length + 3);
    if (a.startsWith(`-${short}`) && a.length > 2 && !a.startsWith('--')) return a.slice(2);
  }
  for (let i = 0; i < args.length; i += 1) {
    const a = /** @type {string} */ (args[i]);
    if (a === '--') return args[i + 1] ?? '';
    if (/^-[A-Za-z]$/.test(a) && takesValue.includes(a.slice(1))) i += 1;
    else if (!a.startsWith('-') || a === '-') return a;
  }
  return '';
}

/**
 * Whether the command, given a file on its argument list or on stdin, prints every line of it.
 * @param {string} program @param {string[]} args
 */
function printsWhole(program, args) {
  if (PRINTERS.has(program)) return !has(args, /^-(totalcount|head|first|tail|last)\b/i);
  if (program === 'head' || program === 'tail') {
    const count = args.join(' ').match(/(?:-n\s*|--lines=|-)(\+?)(\d+)/);
    if (!count) return false;
    return count[1] === '+' ? Number(count[2]) <= 1 : Number(count[2]) > 1000;
  }
  if (program === 'sed') {
    if (has(args, /^(-i|--in-place)/)) return false;
    const quiet = has(args, /^(-[a-z]*n[a-z]*|--quiet|--silent)$/i);
    const script = scriptOf(args, 'e', 'expression', 'f');
    if (quiet) return /^\s*(1\s*,\s*\$\s*)?p\s*;?\s*$/.test(script);
    return !/^\s*\d+\s*q\s*$/.test(script);
  }
  if (/^[gmn]?awk$/.test(program)) {
    if (has(args, /^(-f|--file)/)) return false; // the program is in a file we don't read
    const script = scriptOf(args, '', '', 'Fv');
    return !/NR|\/.+\/|==|!=|~|<|>|\bif\b|\bexit\b|\bnext\b/.test(script);
  }
  if (GREPS.has(program)) {
    if (
      has(
        args,
        /^(-[a-z]*[clLq][a-z]*|-m|--(count|files-with(out)?-match(es)?|quiet|silent|max-count.*))$/,
      )
    )
      return false;
    if (has(args, /^-[a-z]{0,3}v[a-z]{0,3}$/) || has(args, /^(--invert-match|-notmatch|\/v)$/i))
      return true;
    return MATCH_ALL.has(scriptOf(args, 'e', 'regexp', 'efmABCdDgtTj'));
  }
  if (program === 'git') {
    const sub = args.find((a) => !a.startsWith('-'));
    if (sub === 'blame' || sub === 'annotate') return true;
    return (sub === 'show' || sub === 'cat-file') && has(args, /:/);
  }
  return false;
}

/** @param {{ words: string[] }} command */
function limits(command) {
  const { program, args } = programOf(command.words);
  if (COUNTERS.has(program) || program === 'head' || program === 'tail') return true;
  if (program === 'select-object' || program === 'select')
    return has(args, /^-(first|last|index|skip)/i);
  return (
    ['sed', 'awk', 'gawk', 'mawk', 'nawk', ...GREPS].includes(program) &&
    !printsWhole(program, args)
  );
}

/** @param {string} command @returns {string | null} the reason to block, or null */
export function checkShell(command) {
  for (const pipeline of parseShell(command)) {
    for (const [index, cmd] of pipeline.entries()) {
      const { program, args } = programOf(cmd.words);
      const writes = cmd.redirects.filter((r) => r.op.includes('>')).map((r) => r.target);
      if (program === 'tee' || /^(set-content|add-content|out-file|sc|ac)$/.test(program))
        writes.push(...args);
      if (writes.some(isEnvFile)) return ENV_NOTE;

      const inputs = [...args, ...cmd.redirects.filter((r) => r.op === '<').map((r) => r.target)];
      const big = inputs.map(bigFileIn).find(Boolean);
      if (!big || !printsWhole(program, args)) continue;
      if (cmd.redirects.some((r) => r.op === '>' || r.op === '>>' || r.op === '>|')) continue;
      if (pipeline.slice(index + 1).some(limits)) continue;
      const file = BIG_FILES[big];
      return `Blocked: this command prints ${file.name} whole. ${file.instead} Or pipe it through head, grep or sed -n.`;
    }
  }
  return null;
}

/** @param {string} filePath the nearest folder that exists, so git can run there */
function existingDir(filePath) {
  let dir = path.dirname(filePath);
  while (!existsSync(dir) && path.dirname(dir) !== dir) dir = path.dirname(dir);
  return dir;
}

/** @param {string} filePath @returns {string | null} the migration's repo path if it is on origin/main */
function mergedMigration(filePath) {
  const match = slashes(filePath).match(/(?:^|\/)(supabase\/migrations\/[^/]+)$/);
  if (!match) return null;
  try {
    execFileSync('git', ['cat-file', '-e', `origin/main:${match[1]}`], {
      cwd: existingDir(filePath),
      stdio: 'ignore',
    });
    return match[1];
  } catch {
    return null; // not on origin/main, or no git: a new migration is allowed
  }
}

/**
 * @param {{ tool_name?: string, tool_input?: Record<string, unknown> }} input
 * @returns {string | null} the reason to block, or null to allow
 */
export function decide({ tool_name: tool = '', tool_input: toolInput = {} }) {
  const filePath = String(toolInput.file_path ?? toolInput.notebook_path ?? '');
  if (tool === 'Read') {
    const big = bigFileIn(filePath);
    if (big && (typeof toolInput.offset !== 'number' || typeof toolInput.limit !== 'number')) {
      const file = BIG_FILES[big];
      return `Blocked: ${file.name} is never read whole (CLAUDE.md "Finding things"). ${file.instead}`;
    }
  }
  if (SHELL_TOOLS.has(tool)) return checkShell(String(toolInput.command ?? ''));
  if (EDIT_TOOLS.has(tool) && filePath) {
    if (isEnvFile(filePath)) return ENV_NOTE;
    const migration = mergedMigration(filePath);
    if (migration)
      return `Blocked: ${migration} is already on origin/main, so it may be applied (rule 0.4.6). Never edit an applied migration: add a new one with \`supabase migration new <name>\` instead.`;
  }
  return null;
}

if (import.meta.main) {
  try {
    let stdin = '';
    for await (const chunk of process.stdin) stdin += String(chunk);
    const reason = decide(JSON.parse(stdin || '{}'));
    if (reason) {
      process.stderr.write(`${reason}\n`);
      process.exit(2);
    }
  } catch (error) {
    // Fail open: a broken guard must not stop every tool call. Claude Code shows this notice.
    process.stderr.write(
      `guard hook error: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  }
}
