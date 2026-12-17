# 10. Decisions, and dead ends not to retry

Part of [MIGRATION_HANDOFF.md](../../MIGRATION_HANDOFF.md). Every architectural decision has an
ADR in `docs/adr/` (indexed in `docs/adr/README.md`); each stage plan lists its own decisions
(D1, D2 ...). Read those before re-deciding anything. This page lists what a new session most
needs, and the traps already found.

## Standing decisions by the Owner

| When (IST) | Decision | Where recorded |
|---|---|---|
| 11 Dec, 2:12 AM | Merge each PR into `main` once its CI is green (decision card). Covers every merge in this build. A new account's auto mode can't see that card, so confirm it once with the Owner. | this page |
| 11 Dec, 1:48 PM | Merge Stage 0 TG11 (PR #29) although its Vercel preview failed | done |
| 11 Dec, 1:49 PM | Public-page JavaScript budget 150 KB gzipped, not 120 (an empty Next.js 16 page is 137 KB) | ADR-0026, PERF-N-003 |
| 11 Dec | Decide everything without asking; don't disturb (exam period). Later: keep building, do dashboard steps in the Owner's Chrome, ask only for 2FA codes | project memory |
| 12 Dec | Keep building: start Stage 1 before the Owner's Stage 0 UAT (spec 0.2 normally forbids it) | STATUS.md |
| 12 Dec, 6:29 AM | Allow exactly two `nosemgrep` exceptions in the seed generator (`scripts/seed/sql.ts` insert line, `render.ts` link-scheme line). A third needs the Owner's own tap | stage-01-plan |
| 12 Dec, 4:55 PM | Taps and toggles animate as CSS transitions timed from the motion registry | ADR-0028 |
| 12 Dec, 4:55 PM | Session cookies stay readable by the browser (not HttpOnly) so sync runs through the browser client | ADR-0029 |
| 12 Dec, 7:45 PM | Add jsdom and `@testing-library/dom` as dev dependencies for component tests | ADR-0030 |
| 12 Dec | Stage 1 D1 own Pwned Passwords range check, D2 sliding 30-day auth cookie, D3 theme default "system" (D1 to D9 as recommended) | stage-01-plan |
| 13 Dec, 3:48 PM | Pause all work until the Owner says to resume | project memory, this handoff |
| 14 Dec | The handoff's private material (chats, memory, account details) goes in a private download, not the public repo | this handoff |

Accepted under the "decide without me" instruction, open to the Owner's veto: ADR-0027 (browser
Sentry lazy and without traces); Stage 7 D12 (the 5.10 projection uses the last four ISO weeks'
rate when they hold at least 5 sessions, else the term rate, because the literal formula always
equals the current percentage).

## Key technical choices and why

- **Free tiers only** (ADR-0002); stop and ask before anything costs money.
- **Offline-first personal data** (ADR-0007): Dexie in the browser, an outbox, `sync_push` and
  `sync_pull` RPCs; last writer wins; one tab runs the engine under a Web Lock, the others follow
  over a BroadcastChannel.
- **Vercel builds from the repo root** with a root `vercel.json` (ADR-0025) instead of Root
  Directory `apps/web`, because the monorepo's workspace packages must be installed.
- **Split CSP** (ADR-0023): nonces on dynamic pages, a static policy on prerendered ones.
- **Every user-facing error has a stable code** (ADR-0018), with text in `messages/en.json`.
- **Pinned exact versions** of everything (ADR-0021 lists them and what is held back).
- **Rate limits fail open, Turnstile fails closed**: a Redis outage must not lock students out; a
  bot check that can't answer must not let bots in.
- **No hand-written `useMemo`/`useCallback`/`memo`**: the React Compiler does it.
- **Stage 1 TG12 and TG13 were each split into two PRs** to keep reviews small (plan records it).

## Dead ends and workarounds (do not retry)

| Tried | What happens | Do this instead |
|---|---|---|
| Working through the Owner's Windows PC with device shell or laptop Remote Control threads | The PC's Linux shell fails to start (low disk); laptop threads were stopped on 11 Dec at the Owner's request | Work in Claude cloud sessions. Read local files only if asked |
| One thread per stage, in parallel | `packages/core` scaffolds and shared files collided; the Owner stopped it on 11 Dec | One chronological build thread; one PR per task group |
| `gh pr`, `gh issue`, GraphQL, branch protection or Actions settings APIs from a cloud session | Refused by the cloud proxy | `gh api` REST for PRs and commits; protection and secrets in the Owner's browser |
| Waiting for a "checks green" event after opening a PR | Sometimes no event comes (a body-edit rerun); the build idled 2 hours once | Schedule your own check about 25 minutes after opening a PR |
| `supabase start` with the full stack in a cloud container | PostgREST image can't be pulled (Docker Hub 429, blob hosts blocked) | Database and Auth only (`-x ...`, as CI does); pgTAP for the rest |
| OSV-Scanner online from a cloud container | `api.osv.dev` is blocked | `osv-scanner scan source -L pnpm-lock.yaml --offline-vulnerabilities --download-offline-databases` |
| Fetching the live `vercel.app` site from a cloud container | Blocked by the proxy | Vercel commit statuses, or the Owner's Chrome |
| Node 22 (the cloud default) | `.npmrc` is engine-strict for Node 26 | Download Node 26 from nodejs.org, install pnpm 10.34.9 |
| Relying on Vercel `deployment_status` events | This project never sends them | `repository_dispatch` (`vercel.deployment.success`) starts `preview.yml` |
| `Sentry.init` in `instrumentation-client.ts` | 81 KB on every page's first load | The lazy bare client (ADR-0027) |
| Phosphor icons through the package | Ships all six weights (about 4 KB gzipped) | Bold-only paths in `packages/ui/src/components/icons.tsx` |
| zod and react-hook-form in the browser bundle | Breaks the 150 KB budget | `zod/mini` schemas loaded after the page; no react-hook-form |
| `@supabase/ssr` cookie defaults | It forces a 400-day max age | `withSessionLifetime` in every client's `setAll` |
| next-intl `t.raw` on a whole object | Only leaf keys work | Read the topics from the imported `en.json` (`help-content.ts`) |
| `router.refresh()` after a thrown server action | Offline, it navigates to the browser's error page | Only a returned SYS-900 reloads the lists |
| Adding a server action to a page | Turbopack re-splits shared chunks and the budget moves | Compare chunk lists with `route-bundle-stats.json` |
| `mouse.wheel` in mobile WebKit Playwright | Not supported | `window.scrollTo` |
| Leaving a local server on port 3100 | Playwright reuses it and the smoke set's SEC-S-005 test fails without `CRON_SECRET` | Stop it before running the smoke set |
| A third `nosemgrep`, even with a coordinator's note | The guard refuses without the Owner's own tap | Ask the Owner with a decision card, or avoid the pattern |
| Root `global-error.tsx` in TG13 | Skipped on purpose (plan records why) | Keep `(public)/error.tsx` as the one client route file |
| Naming generated folders (`storybook-static`) in a CLAUDE.md map | `check:map` fails in CI, where they don't exist | Name only committed paths |
