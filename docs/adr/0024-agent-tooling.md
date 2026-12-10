# ADR-0024: Agent tooling for Claude Code

- Status: Accepted
- Date: 2026-12-10

## Context

The Agent (Claude Code) plans, writes, tests and reviews all of Attendo Web (spec 15.1). Three
things make that hard to do well over eleven stages:

- Context is limited. The spec is about 41k tokens and grows with the code, so the Agent must
  find the few rules that matter for the file in hand, not reread everything (15.9 keeps
  `CLAUDE.md` under 100 lines).
- Some mistakes are expensive and easy to make: editing an applied migration, reading a secret,
  running a command against a hosted Supabase project, using the service-role key outside
  internal jobs (0.4 rules 1, 4, 6).
- 15.1 asks for a review of every PR in a separate, fresh context, against the 15.6 checklist.

The Owner approved the agent tooling with the Stage 0 plan (TG3, TG4), and decision D5 (two lint
plugins outside the 3.3 list) needs an ADR under rule 0.4.5.

## Decision

1. **Hooks and permissions (TG3).** `.claude/settings.json` registers two Node hooks:
   - `.claude/hooks/guard.mjs` (PreToolUse) blocks whole reads of the spec and the curriculum
     CSV, edits to `.env*` other than `.env.example`, and edits to migrations already on
     `origin/main`, each with what to do instead;
   - `.claude/hooks/format.mjs` (PostToolUse) runs Prettier and `eslint --fix` on the edited file
     and prints only what's left.

   Permissions deny reads of generated folders and the lockfile, and every Supabase command that
   changes a hosted project (`link`, `db push`, `--linked`, `--remote`), in both CLI 2 and 3
   forms. `scripts/check-claude-map.mjs` fails CI when a `CLAUDE.md` map names a missing path.
   Tools print little by default (vitest `dot`, Playwright `line`, turbo errors only); CI keeps
   the GitHub reporters.
2. **TypeScript language server plugin.** `typescript-lsp@claude-plugins-official` is enabled in
   `.claude/settings.json`, so the Agent can go to definitions and find references instead of
   reading whole files. It's a Claude Code plugin, not an npm package, and costs nothing. The
   Owner installs `typescript-language-server` once on the PC (TG19).
3. **Path-scoped rules (TG4).** `.claude/rules/*.md` each carry a `paths:` list, so Claude Code
   loads them only when a matching file is in play:

   | Rule file | Paths |
   |---|---|
   | `migrations.md` | `supabase/migrations/**`, `supabase/tests/**` |
   | `core.md` | `packages/core/**` |
   | `sync.md` | `packages/sync/**` |
   | `features.md` | `apps/web/src/features/**` |
   | `internal-jobs.md` | `apps/web/src/server/internal/**`, `apps/web/src/app/api/internal/**` |

   Each is a short list of the spec rules for that code, with section numbers. The spec stays the
   source of truth; a rule file never adds a requirement of its own.
4. **Reviewer subagent (TG4).** `.claude/agents/reviewer.md` reviews a PR diff in its own context
   with read-only tools (Read, Grep, Glob, and Bash for read-only git only), against 15.6 and the
   0.4 rules, and reports Blocking and Non-blocking findings with `file:line`. Every PR gets this
   pass before it merges (plan decision D7). The Owner still approves production releases.
5. **Skills (TG4).**
   - `/status` prints progress bars per stage and per task group, plus the next action, from
     `docs/stages/STATUS.md`. A small Node script (`progress.mjs`) does the parsing, so the
     output is the same every time; its `node --test` suite runs in CI and also checks that the
     real STATUS.md still parses.
   - `/handoff` updates STATUS.md at the end of a task group or session: boxes, stage state,
     next action, Owner steps and open issues. It never writes secret values.
6. **Two lint plugins (D5).** `@next/eslint-plugin-next` and `eslint-plugin-react-hooks` are
   added to the shared preset in `packages/config` in TG10, together with the Next.js app,
   pinned exactly and listed in ADR-0021 then. Next.js 16 no longer ships `next lint`, and these
   catch real bugs: the rules of hooks, the React Compiler rules (PERF-N-010) and misuse of
   `next/link` and `next/image`. `@attendo/config` is only ever a dev dependency, so neither
   plugin reaches the browser or the server bundle.
7. **graphify deferred.** graphify, a tool that builds a knowledge graph of the code for an
   agent's context, waits for a trial in Stage 4, when there's enough code to measure whether it
   saves context. Until then the `CLAUDE.md` maps, the folder `CLAUDE.md` files, the rules above
   and the language server do that job. Adopting it after the trial needs its own ADR.

## Consequences

- The Agent loads the right rules for the file it edits without growing `CLAUDE.md`, and the
  guard hook stops the most expensive mistakes before they happen.
- Every PR gets a repeatable review against the same checklist. It's the same model reviewing,
  in a fresh context, so it doesn't replace the Owner's approval of production releases.
- The rule files repeat parts of the spec. When a spec section they cite changes, the rule file
  changes in the same PR; the reviewer checks this under "Docs".
- STATUS.md now has a fixed shape (`## Stages` table, `## Stage N task groups` checklists,
  `## Next action`). The `/status` test fails CI if an edit breaks it.
- Two more dev dependencies to keep updated (Dependabot from TG15).

## Alternatives considered

- Put every rule in `CLAUDE.md`: breaks the 100-line limit in 15.9, and loads migration rules
  while editing a React component.
- Review with a general code-review skill: 15.1 allows it, but a project subagent carries the
  15.6 checklist and the 0.4 rules itself and can be limited to read-only tools.
- Let the model draw the `/status` bars from STATUS.md: cheaper to write, but the numbers can
  drift between runs, and nothing tests them.
- Lint with the 3.3 list only (D5 option 2): misses hook-order bugs and Next.js misuse that
  `next lint` used to catch.
- Adopt graphify now: there's no application code yet, so there's nothing to graph and nothing
  to measure.
