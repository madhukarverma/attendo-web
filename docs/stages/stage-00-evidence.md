# Stage 0 evidence

Proof for each task group and exit gate (spec 0.2 step 6). TG19 completes this file.

## TG2: monorepo, toolchain, first CI

Run locally on 27 Nov 2026 (Windows 11, Node 26.13.1, pnpm 10.34.9, gitleaks 8.30.1).

- A bad commit message is rejected by the `commit-msg` hook:
  `git commit -m "Added the monorepo stuff"` failed with commitlint `type-empty` and
  `subject-empty` ("found 2 problems"), and no commit was made.
- A staged fake key is blocked by the `pre-commit` hook: a file holding a made-up GitHub token
  (`ghp_` plus 36 random characters) was staged and `git commit -m "chore(config): fake key test"`
  failed with gitleaks reporting "leaks found: 1". The file was then unstaged and
  deleted.
- Gates: `pnpm format:check`, `pnpm lint` (zero warnings), `pnpm typecheck` (no TypeScript
  packages yet), `pnpm test` (11 preset tests pass: 4.5 boundaries, SEC-S-009, jsx-a11y on
  ESLint 10, rule 0.4.11), `pnpm knip`, `gitleaks git` over the full history (no leaks) and
  `pnpm audit --audit-level=high` (no known vulnerabilities) all pass.
- CI: the first green `ci` run is linked from the TG2 pull request.

## TG3: hooks, permissions, quiet output, map check

Run on 10 Dec 2026 (Linux cloud session, Node 26.15.0, pnpm 10.34.9, gitleaks 8.30.1).

- Live demo: the PreToolUse guard, fed the payload Claude Code sends for a Read of
  `docs/ATTENDO_WEB_SPEC.md` with no offset and limit, exits 2 and prints "Blocked:
  docs/ATTENDO_WEB_SPEC.md (about 41k tokens) is never read whole (CLAUDE.md "Finding things").
  List its headings with `grep -n '^#' docs/ATTENDO_WEB_SPEC.md`, then read only the section you
  need". The same Read with `offset: 76, limit: 22` exits 0.
- `pnpm test:tooling` (56 `node --test` cases, part of `pnpm test` in CI) covers every block and
  allow case: whole reads of the spec and curriculum, shell commands that print either file whole
  (Bash and PowerShell forms), `.env` writes by tool and by shell redirect, edits to a migration on
  `origin/main` (against a throwaway git repository), the format hook (format, fix, report what
  remains, ignore, skip) and the map check. `packages/config/test/reporters.test.js` proves the
  quiet reporters locally and the GitHub reporters in CI.
- The map check caught a real slip while this PR was written: the new hooks row named `.env` in
  backticks, and `pnpm check:map` failed with "CLAUDE.md:17: `.env` does not exist".
- Gates: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm check:map` and
  `pnpm knip` pass.
- Branch protection: GitHub refused the protection API call from the cloud session ("Write access
  to this GitHub API path is not permitted through this proxy"), so it is an Owner step in
  STATUS.md.

## TG8: motion registry and Storybook

Run on 11 Dec 2026 (Linux cloud session, Node 26.15.0, pnpm 10.34.9).

- The registry is at `packages/ui/src/motion/modes.ts`, not spec 9.8's
  `packages/ui/motion/modes.ts`, next to TG7's `src/color/` and `src/shape/`, so the package's
  tsconfig, Vitest and coverage globs cover it.
- `packages/ui/src/motion/modes.test.ts`: Apple uses the 9.8 table values and its tokens settle
  within 300 ms (MOT-U-001 itself is proven with the first animated components); None disables
  everything (instant springs and timings, no idle loops); with no choice, reduced motion
  selects None and otherwise Apple; an explicit choice always wins (SET-F-030).
- Reviewer pass (fresh context): one Blocking finding, fixed: ADR-0021 had changed the planned
  `motion` major; it stays 14.x.
- `pnpm --filter @attendo/ui build-storybook` builds Storybook 11.0.4 in about 7 seconds. The
  Colours (tokens, subjects, contrast pairs), Type, Space, radius and depth, and Motion stories
  render with no page errors in Chromium, each colour and depth story in Light and Dark panels.
- Storybook 10.6.10 (the plan's major) failed `pnpm audit --audit-level=high` through
  `@storybook/builder-webpack5 > webpack-dev-middleware` ^6 (GHSA-g84c-rxfj-3j2c), so 11.0.4 is
  pinned instead (ADR-0021).
- Gates: `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm knip`,
  `pnpm check:map` and `pnpm audit --audit-level=high` pass.
