# 11. Claude Code setup, preferences, and moving accounts

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md).

## In the repository (carries over by itself)

| Piece | Where | What it does |
|---|---|---|
| Permissions | `.claude/settings.json` | Allows routine git reads and pnpm checks; denies reading `.env*`, the lockfile and build output, `git push --force`, and any `supabase link`, `db push` or remote reset |
| PreToolUse hook | `.claude/hooks/guard.mjs` | Blocks whole reads of the spec and the curriculum CSV, writes to `.env` files (only `.env.example` may change), and edits to migrations already on `origin/main`. A guardrail, not a security boundary |
| PostToolUse hook | `.claude/hooks/format.mjs` | Runs Prettier, then `eslint --fix`, on each file Claude edits; prints only what remains |
| Subagent | `.claude/agents/reviewer.md` | Read-only reviewer for a PR diff (spec 15.6 checklist, 0.4 rules); run before every merge |
| Skills | `.claude/skills/status/`, `handoff/`, `apple-design/`, `animation-performance/` | `/status` progress bars from STATUS.md; `/handoff` updates STATUS.md at the end of a task group; motion and design guidance |
| Path rules | `.claude/rules/migrations.md`, `core.md`, `sync.md`, `features.md`, `internal-jobs.md` | Extra rules loaded when editing those folders |
| Plugin | `enabledPlugins` in `.claude/settings.json` | `typescript-lsp@claude-plugins-official`; needs `npm install -g typescript-language-server typescript` on the machine (an open Owner step) |
| Maps | `CLAUDE.md` in the root, `apps/web/`, `packages/*`, `supabase/`, `scripts/` | Where things live; `pnpm check:map` keeps every listed path real |

There is no `.mcp.json` (no project-level MCP servers) and no `.claude/commands/` folder; the slash
commands are the skills above.

## Tied to the old Claude account (must be set up again)

None of these move with the repository:

- **GitHub access for Claude cloud sessions**: connect GitHub in the new account
  (claude.ai/connect-github) and make sure the Claude GitHub App is installed on this repository
  (the repository owner may need to approve it).
- **The Claude Code cloud environment**: a new environment with this repository, a network policy
  that reaches the package registries, nodejs.org (Node 26) and storage.googleapis.com (OSV's
  offline database), and any setup script.
- **Claude in Chrome**: the browser extension signed in to the new account. The old build used it
  for every dashboard step (Vercel, Supabase, Cloudflare, GitHub settings), with the Owner typing
  2FA codes. No Supabase, Vercel, Sentry, Cloudflare or Upstash MCP connector was used.
- **Project memory**: the old project's memory notes don't move. The private handoff pack has them
  word for word; give them to the new project or let its first session read this handoff.
- **The progress tracker page** (a public Claude artifact titled "Attendo build progress"): it
  belongs to the old account. The private pack has its HTML, so the new account can publish its
  own copy (the link changes).
- **Account plugins** installed on the old account (engineering, design, claude-code-setup, figma):
  optional; none is required by the build.
- **Chats**: the old account's full history comes from claude.ai Settings > Privacy > Export data.
  The private pack also has word-for-word transcripts of the project chat and threads.

Two accounts on one machine with the Claude Code CLI: run the second with its own config folder,
for example `CLAUDE_CONFIG_DIR=~/.claude-account2 claude`, so sign-ins and settings stay apart.

If the work moves to another computer, back up each local `.env.local` separately (never in git).

## How the Owner likes to work

- Plain, short updates. Lead with the result. No secret values in chat, ever: name the variable
  and where it goes, and the Owner enters it.
- Decide technical questions yourself and keep going; ask only for things only the Owner can do
  (2FA codes, dashboard sign-ins, a money question, a third Semgrep exception). Use a decision card
  for real choices.
- Tell the Owner each time something visible reaches the live site, with the link and what to
  look at. A PR's preview link can be shared before the merge.
- Keep the progress tracker current: it follows the stage being built and shows a working, waiting
  or paused badge.
- Work in the cloud, not on the Owner's laptop. One chronological build thread; no parallel
  threads unless asked.
- "Pause" means stop everything until the Owner says resume. After a resume, carry on by yourself
  after each usage-limit reset.
- Estimates: about 2 hours per task group (3 to 4 for screens). Semester II starts 4 Jan 2027;
  attendance and timetable first was offered as a priority.
- Only free tiers. Stop and ask before anything costs money.

## Archive this handoff

Once the new account is up to speed, delete or archive `MIGRATION_HANDOFF.md` and `docs/handoff/`
(for example move them under `docs/archive/`) and remove their row from the root `CLAUDE.md` map,
in the same PR, so `pnpm check:map` stays green.
