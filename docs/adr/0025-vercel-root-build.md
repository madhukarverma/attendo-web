# ADR-0025: Vercel builds apps/web from the repository root

- Status: Accepted
- Date: 2026-12-11

## Context

The Stage 0 plan (clarification g, TG14) had the Owner import the repository into Vercel with
Root Directory `apps/web`, put `regions: ["bom1"]` in `apps/web/vercel.json`, and set the
production branch to `production` (spec 15.4). Clarification d says there is no production
deployment until Stage 1.

On 11 Dec 2026 the Owner imported the project early, as `attendo-web` with Root Directory `./`
and framework preset Other (domain attendo-web-lovat.vercel.app), set the environment variable
names of 20.1, and asked for a working link to watch the build as it lands. The Owner also asked
the Agent to decide everything without approvals while they are away.

With Root Directory `./`, Vercel finds no Next.js app: the first deployments of `main` failed.

## Decision

- A root `vercel.json` sets the Next.js preset, installs with pnpm 10.34.9
  (`--frozen-lockfile`), runs `next build` for `@attendo/web`, reads `apps/web/.next`, and pins
  the function region to `bom1`.
- Vercel's Next.js builder resolves `next` from the Root Directory, so the root `package.json`
  lists `next` as a dev dependency with the same pin as `apps/web` (knip ignores it there). The
  builder packages the app from `relativeAppDir: "apps/web"` in `required-server-files.json`.
- Until Stage 1, `main` deploys to the project domain. It only serves placeholder pages: no
  sign-in, no data, nothing indexed beyond the public placeholders.
- Before Stage 1 goes live (clarification d), the Owner sets the Production Branch to
  `production` in the Vercel dashboard (spec 15.4). From then on `main` deploys to the staging
  branch URL and `production` to the project domain. This is an Owner step in STATUS.md.

## Consequences

- No dashboard change is needed now, and the Owner gets a live link from TG10 on.
- Two places pin `next`: `apps/web/package.json` and the root `package.json`. They are bumped
  together (ADR-0021 says so).
- Free tier: one Hobby project, as planned (ADR-0002). No new service.
- If the Owner later sets Root Directory to `apps/web`, the root `vercel.json` and the root `next`
  dependency are removed and `apps/web/vercel.json` keeps only the region.

## Alternatives considered

- Ask the Owner to change Root Directory to `apps/web` now: the plan's layout, but it needs a
  dashboard change while the Owner asked not to be disturbed, and nothing deploys until then.
- Legacy `builds` in `vercel.json` with `@vercel/next`: ignores the project's build settings
  and serves the app under `/apps/web` unless rewritten. More fragile than the preset.
