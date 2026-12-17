# ADR-0031: Releases take their version from a version PR, and ship without source maps for now

- Status: Accepted
- Date: 2026-12-17

## Context

Spec 15.7 lists the Release workflow's steps. Step 2 is `changeset version`, and ADR-0019 says
the workflow runs it. Step 6 uploads source maps to Sentry and deletes them from the deployment
(PUB-N-011). Stage 1 TG15 writes the workflow (`.github/workflows/release.yml`).

- `main` takes changes only through pull requests, with the 15.5 checks required and linear
  history, admins included (15.2, ADR-0019). A workflow can't push the version commit to `main`.
  It could open a pull request with its own token, but GitHub starts no workflow for events that
  token causes, so that pull request would never get its required checks. Getting round that
  takes a personal access token or a GitHub App of our own, one more secret the Owner would have
  to make and paste (20.1).
- Step 1 checks that `main` is green. A commit the workflow made itself would deploy without
  having passed any check.
- `@sentry/nextjs` uploads source maps through `withSentryConfig`, which ADR-0027 left out until
  releases. The upload needs `SENTRY_AUTH_TOKEN` (20.1) in Vercel's Production environment, a
  secret only the Owner can create and paste, and it wraps the build of every page, while
  `/onboarding` sits within 1 KB of the 150 KB public budget (ADR-0026). Production must still
  serve no source maps (SEC-S-026, `productionBrowserSourceMaps: false`).
- Semester II starts on 4 Jan 2027 (spec 1.2), and release 0.1.0 has to reach students before it.

The Owner has asked the Agent to decide technical matters without approval questions, so this
ADR is Accepted on that instruction, as ADR-0027 was. The Owner can revisit it at the Stage 1 UAT.

## Decision

- **Step 2 happens before the workflow**, in a version pull request titled
  `chore(release): X.Y.Z`: `pnpm changeset version` uses up every changeset, sets `apps/web`'s
  version and writes `apps/web/CHANGELOG.md` (CONTRIBUTING.md, Releases). It merges like any other
  pull request, with every check green. The workflow then reads that version and refuses to
  release while a changeset waits, while the version is still 0.0.0, or when the tag already names
  another commit. A dry run reports the same problems as warnings and goes on with its other
  checks.
- **Step 6 waits.** Releases build no source maps, so none are served (PUB-N-011, SEC-S-026) and
  none are uploaded. Browser errors reach Sentry with minified stack frames; server errors keep
  their frames, as today. The upload comes in a pull request of its own once the Owner has put a
  Sentry organization token in Vercel's Production environment, at the latest in Stage 10, and
  that pull request writes the ADR which replaces this part.

## Consequences

- Each release takes one extra pull request, made by the Agent, before the Owner starts the
  workflow. Its diff is the release: the version and the changelog that `/changelog` shows (from
  Stage 1 TG16 on), reviewed before anything ships.
- No personal access token is stored anywhere, and production only ever deploys a commit whose
  checks passed on `main`.
- Until the upload exists, a browser error is harder to place: Sentry shows positions in minified
  chunks, which the same commit's build can map back by hand.
- ADR-0019's line that the workflow runs `changeset version` is superseded by this ADR; the rest
  of ADR-0019 stands.

## Alternatives considered

- **`changesets/action` opening the version pull request**: needs a personal access token for
  that pull request's checks to run, and a token with write access to the repository is a larger
  risk than one extra pull request.
- **The workflow commits the version straight to `main`**: branch protection refuses it, and
  allowing it would let a workflow skip the required checks.
- **Building the upload now**: needs the Owner's Sentry token before 0.1.0, changes the build of
  every page near the public budget, and adds risk to the first release for a debugging aid.
