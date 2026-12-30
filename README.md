# Attendo Web

Know exactly how many classes you can miss. A free attendance and student-life app for NIT
Trichy MCA students (batch 2026-29), built as an installable web app: attendance per subject with
the 75% rule, timetable and calendar, class groups, tasks, a focus timer, grades (SGPA and CGPA),
friends and push reminders.

**Status:** Stage 1 (accounts, onboarding, settings and the public site) is live since
[release 0.1.0](docs/releases/v0.1.0.md), on top of Stage 0 (Foundations). Progress per stage and
task group is in [docs/stages/STATUS.md](docs/stages/STATUS.md). Live, changing only at a release:
https://attendo-web-lovat.vercel.app

## Run it locally

You need:

- Node.js 26 (the repository refuses other majors; `.nvmrc` says which) and pnpm 10.34.9
  (`npm install -g pnpm@10.34.9`: Node 26 no longer ships Corepack);
- Docker, for the local Supabase database;
- gitleaks 8.30.1 on your `PATH`, for the pre-commit secret check.

```sh
pnpm install
cp apps/web/.env.example apps/web/.env.local   # fill in values; never commit this file
pnpm dev                                       # the app at http://localhost:3000
pnpm storybook                                 # the design foundations at http://localhost:6006
```

The database (Auth and Postgres only):

```sh
pnpm exec supabase start -x realtime,storage-api,imgproxy,kong,mailpit,postgrest,studio,edge-runtime,logflare,vector,supavisor
pnpm exec supabase db reset    # every migration from scratch
pnpm exec supabase test db     # pgTAP
```

Where each environment value comes from, and which free accounts the project uses:
[docs/ACCOUNTS_SETUP.md](docs/ACCOUNTS_SETUP.md).

## Common commands

| Command | What it does |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | ESLint (zero warnings), TypeScript, unit and tooling tests |
| `pnpm build` | Builds every package and the app |
| `pnpm --filter @attendo/web test:integration` | The app's server code, sync engine and database together on the local Supabase, without a browser ([its CLAUDE.md](apps/web/integration/CLAUDE.md)) |
| `pnpm --filter @attendo/web test:smoke` | The Playwright smoke set on the local Supabase with the test users (`test:e2e` for all four browsers; setup in `apps/web/CLAUDE.md`) |
| `pnpm seed:test-users` | Creates the 14.3 test users on the local stack or staging, never production |
| `pnpm check:map`, `pnpm check:traceability`, `pnpm knip` | Repository checks CI also runs |
| `pnpm db:types` | Regenerates the database types after a migration |
| `pnpm changeset` | Records a user-facing change for the next release |

## Where to read more

- [docs/ATTENDO_WEB_SPEC.md](docs/ATTENDO_WEB_SPEC.md): the product and engineering spec, the
  single source of truth.
- [docs/architecture.md](docs/architecture.md): how the pieces fit, and what is built so far.
- [CONTRIBUTING.md](CONTRIBUTING.md): branches, commits, pull requests, gates and releases.
- [docs/traceability.md](docs/traceability.md): each requirement ID, its tests and its stage.
- [docs/adr/](docs/adr/README.md): architecture decisions.
- [docs/runbooks/](docs/runbooks/): operations, such as backups and restoring.
- [CLAUDE.md](CLAUDE.md): the map and rules for Claude, which builds the app with the Owner.

`seed/` holds the NIT Trichy data (courses, curriculum, calendars and grading), copied unchanged.
