# ADR-0003: Monorepo with pnpm workspaces and Turborepo

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo has one web app, but its logic splits into parts with different rules (spec 4.2, 4.5):
pure domain formulas with no I/O (`packages/core`), database types and schemas (`packages/db`),
the offline engine (`packages/sync`), the design system with Storybook (`packages/ui`) and shared
lint and TypeScript presets (`packages/config`). Each part needs its own tests and coverage gate
(14.1), and the boundaries between them must be enforced, not just agreed. CI must stay lean
(15.4).

## Decision

- One repository holds the app, the packages, the Supabase project, scripts and docs, laid out as
  in 4.2.
- pnpm workspaces link the packages (`apps/*`, `packages/*`). pnpm is pinned to 10.34.9
  (decision D2, ADR-0021). Workspace packages are named `@attendo/<name>`.
- Turborepo (`turbo` 2) runs `build`, `lint`, `typecheck` and `test` across the workspace,
  respecting dependency order, and caches results so CI runs only what changed.
- `eslint-plugin-boundaries` enforces the import rules in 4.5 (features import other features
  only through `index.ts`; `packages/core` imports only `zod`, `date-fns` and, by clarification
  a, `uuid`; `packages/ui` never imports features).
- A package is created only when it has code: `packages/sync` arrives in Stage 1
  (clarification j), because knip fails on empty packages.

## Consequences

- One pull request can change a formula, its UI and its migration together, with one review.
- Each package has a small, testable surface, and boundary mistakes fail lint, not review.
- Turborepo's cache keeps PR builds short, which matters on shared CI runners.
- pnpm's strict linking catches undeclared dependencies, and pnpm 10 blocks install scripts
  unless listed in `onlyBuiltDependencies` (SEC-S-029).
- There's more config to keep in step (`pnpm-workspace.yaml`, `turbo.json`, `knip.json`,
  per-package `tsconfig.json`). The `CLAUDE.md` map points to each one.

## Alternatives considered

- A single Next.js app with folders instead of packages: boundaries would rest on convention,
  and core logic couldn't be tested and gated on its own.
- npm or Yarn workspaces: slower installs and looser dependency isolation than pnpm.
- Nx: more features than one app needs, and more configuration to learn and maintain.
- Separate repositories per package: versioning overhead with no benefit for one team.
