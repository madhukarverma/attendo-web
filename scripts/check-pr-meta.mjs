// Spec 15.5 item 10: every pull request lists the requirement IDs it implements, and carries a
// changeset when it changes something users see, or says "No changeset: <reason>".
// Usage (CI, pull_request events): PR_BODY, PR_AUTHOR, BASE_SHA and HEAD_SHA in the environment;
// node scripts/check-pr-meta.mjs. The changed files come from `git diff BASE_SHA...HEAD_SHA`.
import { execFileSync } from 'node:child_process';

// Requirement IDs (ATT-F-010, PERF-N-003), ADRs (ADR-0023) and spec sections (4.3, 14.1, 5.10.2),
// which stand in for rules that have no ID (Stage 0 clarification m).
const REQUIREMENT_ID = /\b[A-Z]{2,5}-[A-Z]-\d{3}\b/;
const ADR_ID = /\bADR-\d{4}\b/;
const SPEC_SECTION = /(?<![\w.])\d{1,2}\.\d{1,2}(?:\.\d{1,2})?(?![\w.])/;
// "None" must come with a reason: "None: docs only", "None implemented: this is the plan",
// "None (docs only)".
const NONE_WITH_REASON = /^none\b[^\n]*?[:,(-]\s*\S/im;
const NO_CHANGESET = /^no changeset:\s*\S/im;

// Paths whose changes reach users: app pages and strings, UI components, domain rules.
const USER_FACING = [
  /^apps\/web\/src\//,
  /^apps\/web\/messages\//,
  /^apps\/web\/public\//,
  /^packages\/ui\/src\//,
  /^packages\/core\/src\//,
];
// Tests, stories and test helpers inside those folders don't.
const NOT_USER_FACING = [/\.test\.[cm]?[jt]sx?$/, /\.stories\.[jt]sx?$/, /\/test(-support)?\//];

// Dependabot writes its own body; its PRs are dependency updates (SEC-S-029).
const DEPENDABOT = 'dependabot[bot]';

/** @param {string} body */
export const stripComments = (body) => body.replace(/<!--[\s\S]*?(?:-->|$)/g, '');

/**
 * The text under a "## heading" up to the next "## " heading, without HTML comments.
 * @param {string} body @param {string} heading
 * @returns {string | null} null when the heading is missing
 */
export function section(body, heading) {
  const lines = stripComments(body).replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => l.trim().toLowerCase() === `## ${heading.toLowerCase()}`);
  if (start === -1) return null;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((l) => /^##\s/.test(l));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n').trim();
}

/** @param {string} text */
export const hasRequirementIds = (text) =>
  REQUIREMENT_ID.test(text) ||
  ADR_ID.test(text) ||
  SPEC_SECTION.test(text) ||
  NONE_WITH_REASON.test(text);

/** @param {string} file */
export const isUserFacing = (file) =>
  USER_FACING.some((re) => re.test(file)) && !NOT_USER_FACING.some((re) => re.test(file));

/** @param {string} file */
export const isChangeset = (file) => /^\.changeset\/(?!README\.md$)[^/]+\.md$/.test(file);

/**
 * @param {{ body: string, files: string[], author?: string }} pr
 * @returns {string[]} problems; empty when the PR passes
 */
export function checkPrMeta({ body, files, author = '' }) {
  /** @type {string[]} */
  const problems = [];
  if (author !== DEPENDABOT) {
    const ids = section(body, 'Requirement IDs');
    if (ids === null) problems.push('The body has no "## Requirement IDs" section.');
    else if (!hasRequirementIds(ids))
      problems.push(
        'List the requirement IDs this PR implements under "## Requirement IDs" (for example ATT-F-010, ADR-0023 or a spec section such as 4.3), or write "None: <reason>".',
      );
  }
  const userFacing = files.filter(isUserFacing);
  if (userFacing.length > 0 && !files.some(isChangeset)) {
    const note = section(body, 'Changeset') ?? '';
    if (!NO_CHANGESET.test(note))
      problems.push(
        `These files change what users see, so add a changeset (pnpm changeset) or write "No changeset: <reason>" under "## Changeset":\n${userFacing
          .slice(0, 10)
          .map((f) => `  ${f}`)
          .join('\n')}`,
      );
  }
  return problems;
}

if (import.meta.main) {
  const { PR_BODY = '', PR_AUTHOR = '', BASE_SHA, HEAD_SHA } = process.env;
  if (!BASE_SHA || !HEAD_SHA) {
    process.stderr.write('Set BASE_SHA and HEAD_SHA (and PR_BODY, PR_AUTHOR) to check a PR.\n');
    process.exit(2);
  }
  const files = execFileSync('git', ['diff', '--name-only', `${BASE_SHA}...${HEAD_SHA}`], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  const problems = checkPrMeta({ body: PR_BODY, files, author: PR_AUTHOR });
  if (problems.length > 0) {
    process.stderr.write(`PR checks (15.5 item 10):\n- ${problems.join('\n- ')}\n`);
    process.exit(1);
  }
  process.stdout.write('PR checks: requirement IDs listed; changeset rule met.\n');
}
