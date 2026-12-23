# Migration handoff

State transfer for moving Attendo's work to a new Claude account, written 14 Dec 2026 (IST). The
repository is public, so this file and `docs/handoff/` hold no secrets, emails or personal account
details. Those, plus the old account's memory notes, word-for-word chat transcripts and a
chronological reading guide (`READ_ME_FIRST_TIMELINE.md`), are in a private handoff pack the Owner
downloaded.

Archive this file and `docs/handoff/` once the new account is up to speed (see
[11-claude-code-setup.md](docs/handoff/11-claude-code-setup.md), last section).

## First session in the new account

1. If the private pack is available, read its `READ_ME_FIRST_TIMELINE.md`: the whole history in
   small chunks, oldest first.
2. Read `CLAUDE.md`, then `docs/stages/STATUS.md` (or run `/status`).
3. Read [01-current-work.md](docs/handoff/01-current-work.md): the work as it stood at the move.
   The build was paused for the move and resumed on 17 Dec 2026; STATUS.md says where it is now.
4. The repository was private for the move from 14 Dec and is public again, on purpose: on the
   free plan only a public repository gets enforced branch protection, unlimited Actions minutes
   and secret scanning (settled by the Owner on 18 Dec 2026;
   [03-github.md](docs/handoff/03-github.md)).
5. Stage 1 TG13 part 2, left unreviewed on `wip/account-migration` at the move, was reviewed and
   merged on 17 Dec 2026 (#60), and TG14 to TG16 followed.
6. Go through the open items in the [dashboard-only gaps](docs/handoff/12-dashboard-gaps.md)
   (most were checked on 14 Dec).

## Sections

| File | What it covers |
|---|---|
| [01-current-work.md](docs/handoff/01-current-work.md) | Git branches, uncommitted work, what is done and half-finished, open PRs, open bugs, the exact next task |
| [02-architecture.md](docs/handoff/02-architecture.md) | How the six services fit together, and the links between them that are easy to break |
| [03-github.md](docs/handoff/03-github.md) | Branch strategy, protection, every workflow, Dependabot, git hooks, secret and variable names |
| [04-vercel.md](docs/handoff/04-vercel.md) | Project setup, build overrides, runtimes, proxy, cron, environment variables |
| [05-cloudflare.md](docs/handoff/05-cloudflare.md) | Turnstile (the only Cloudflare product used) |
| [06-supabase.md](docs/handoff/06-supabase.md) | Projects, migration workflow, RLS, Auth, what is not used yet, backups |
| [07-upstash.md](docs/handoff/07-upstash.md) | Redis rate limits: key prefixes, windows, TTLs, fail-open rule |
| [08-sentry.md](docs/handoff/08-sentry.md) | Instrumentation, sampling, scrubbing, source maps and tunnel (neither yet) |
| [09-env-vars.md](docs/handoff/09-env-vars.md) | Every environment variable name, its service and where it is set (names only) |
| [10-decisions.md](docs/handoff/10-decisions.md) | The Owner's standing decisions, key choices and why, dead ends not to retry |
| [11-claude-code-setup.md](docs/handoff/11-claude-code-setup.md) | Hooks, skills, agent, rules, MCP, what must be set up again, the Owner's preferences |
| [12-dashboard-gaps.md](docs/handoff/12-dashboard-gaps.md) | Settings no file in the repository can prove: what the 14 Dec dashboard check found, and what is still open |

## Where the deeper detail already lives

- `docs/ATTENDO_WEB_SPEC.md`: the spec (never read it whole; grep its headings).
- `docs/architecture.md`, `docs/traceability.md`, `docs/adr/`: the design as built and why.
- `docs/stages/`: the stage plans, STATUS.md and the evidence.
- `docs/ACCOUNTS_SETUP.md`, `docs/runbooks/`, `docs/security/threat-model.md`: accounts, operations,
  threats.
