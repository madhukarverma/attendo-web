# ADR-0019: Trunk-based development, Conventional Commits, SemVer and Changesets

- Status: Accepted; where the version is set (`changeset version` in the Release workflow) is
  superseded by [ADR-0031](0031-release-version-pr-no-source-maps-yet.md)
- Date: 2026-12-10

## Context

The Agent writes most of the code and the Owner approves production releases (15.1). Changes
must be small, reviewed and always releasable, and the history must explain itself. The project
is built in stages, each ending in a release (section 18), and every release needs notes and a
changelog (15.7).

## Decision

- **Trunk-based** (15.2): `main` is always releasable and protected (pull requests only, linear
  history, the 15.5 checks required). Branches are short-lived, at most 3 days, named
  `feat/<stage>-<slug>`, `fix/<slug>`, `chore/<slug>` or `docs/<slug>`. Pull requests are
  squash-merged, and the PR title becomes the commit.
- Required approving reviews stay off, because the Agent opens PRs from the Owner's account and
  GitHub doesn't let an author approve their own PR. Review happens in the Agent's review pass;
  in Stage 0 the Agent merges green, reviewed PRs and reports each one (decision D7).
- **Conventional Commits**, enforced by commitlint with the scope list in `commitlint.config.js`
  and a 100-character header limit.
- **SemVer** (15.7): each completed stage is a minor release (Stage 1 is 0.1.0), fixes are
  patches, and Stage 10 ends with 1.0.0. Stage 0 is internal, with no release.
- **Changesets** record user-facing changes in the PR that makes them; the Release workflow runs
  `changeset version`, tags `vX.Y.Z`, applies production migrations and fast-forwards the
  `production` branch, which Vercel deploys (15.4, 15.7). The workflow is written in Stage 1
  (clarification f).

## Consequences

- `main` is the single source of truth, and staging always shows it.
- Small PRs are easy to review and roll back; long-lived branches and big merges don't happen.
- Commit messages and changesets produce release notes with little manual work.
- Production changes only when the Owner starts a release, never on a merge to `main`.
- Commit hooks (commitlint, lint-staged, gitleaks) add a few seconds to each commit.

## Alternatives considered

- GitFlow with `develop` and release branches: more ceremony than one small team needs.
- Deploying production on every merge to `main`: no Owner approval step before real users see a
  change.
- semantic-release: decides versions from commit types alone, which doesn't fit "one stage, one
  minor".
