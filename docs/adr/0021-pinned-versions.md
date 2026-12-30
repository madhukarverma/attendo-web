# ADR-0021: Pinned versions of every tool and package

- Status: Accepted
- Date: 2026-11-27

## Context

Spec 3.1 asks for every tool and package to be pinned exactly, using the major in the 3.3 table
while that major is still supported, and the newest major otherwise, with the reason recorded
here. Unpinned versions let a build change without a commit, which breaks reproducible CI and
makes a supply-chain attack easier (SEC-S-029). The Stage 0 plan (decisions D1, D2 and D4)
settled the majors that differ from the table. Versions were checked with `pnpm view` on
27 Nov 2026.

## Decision

- Every dependency is pinned exactly (`save-exact=true` in `.npmrc`, no `^` or `~`). The lockfile
  is committed and CI installs with `pnpm install --frozen-lockfile`.
- `engine-strict=true`: installs fail on the wrong Node or pnpm.
- pnpm 10 runs no dependency install scripts except those listed in `onlyBuiltDependencies`
  (`pnpm-workspace.yaml`).
- GitHub Actions are pinned by commit SHA, with the tag in a comment. Tools CI downloads are pinned
  by version: gitleaks is checked against the release's SHA-256, OSV-Scanner is built with
  `go install` and checked against the Go checksum database, Semgrep comes from PyPI with `pipx`.
- A package first used in a later task group or stage is pinned when it's added, and this ADR is
  updated in that pull request.

### Runtimes

| Tool    | Pin     | Where                                       | Note                                                     |
| ------- | ------- | ------------------------------------------- | -------------------------------------------------------- |
| Node.js | 26.x    | `.nvmrc`, `engines`, Vercel project setting | Newest LTS that Vercel offers (its default)              |
| pnpm    | 10.34.9 | `packageManager`, `engines`                 | D2: 10.x is still maintained, so the table's major stays |

### Installed in Stage 0 TG2

| Package                                              | 3.3 major | Pin     | Note                                                                                                                                                                                                 |
| ---------------------------------------------------- | --------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript`                                         | 5         | 6.0.3   | D4: 5.x has had no release since 5.9.3 (Sep 2025). 7.x is blocked until `typescript-eslint` supports it (it accepts `<6.1.0`)                                                                        |
| `eslint`                                             | 9         | 10.17.0 | 9.x maintenance ended about Aug 2026, so the newest major is used                                                                                                                                    |
| `typescript-eslint`                                  |           | 8.77.0  |                                                                                                                                                                                                      |
| `eslint-plugin-boundaries`                           |           | 7.4.5   |                                                                                                                                                                                                      |
| `eslint-plugin-jsx-a11y`                             |           | 6.10.2  | Declares ESLint up to 9. It runs on 10: `packages/config/test` proves its rules fire, and `peerDependencyRules` in `pnpm-workspace.yaml` records the exception. Remove it when a release declares 10 |
| `prettier`                                           | 3         | 3.10.3  |                                                                                                                                                                                                      |
| `knip`                                               |           | 6.58.0  |                                                                                                                                                                                                      |
| `husky`                                              |           | 9.1.7   |                                                                                                                                                                                                      |
| `lint-staged`                                        |           | 17.7.1  |                                                                                                                                                                                                      |
| `@commitlint/cli`, `@commitlint/config-conventional` |           | 21.3.0  |                                                                                                                                                                                                      |
| `@changesets/cli`                                    |           | 3.2.0   |                                                                                                                                                                                                      |
| `turbo`                                              | 2         | 2.11.17 |                                                                                                                                                                                                      |

Supporting packages (approved with the Stage 0 plan): `@types/node` 26.6.12,
`eslint-import-resolver-typescript` 4.4.6 (lets the boundaries rule resolve TypeScript imports),
`globals` 17.15.1.

ESLint's recommended rules are read from ESLint's own rule metadata
(`eslint/use-at-your-own-risk`), so `@eslint/js` isn't added (rule 0.4.5).

### Installed in Stage 0 TG6

Versions checked with `pnpm view` on 10 Dec 2026.

| Package  | 3.3 major | Pin    | Note                                                                                                    |
| -------- | --------- | ------ | ------------------------------------------------------------------------------------------------------- |
| `uuid`   | 11        | 11.1.1 | Newest 11.x, still patched, so the table's major stays. `packages/core` may import it (clarification a) |
| `vitest` |           | 5.1.2  | Newest stable                                                                                           |

Supporting packages (approved with the Stage 0 plan): `@vitest/coverage-v8` 5.1.2 (must match
`vitest`), `vite` 8.4.6 (the required peer of `vitest`, newest 8.x, pinned so the lockfile doesn't
pick it on its own).

### Installed in Stage 0 TG7

Versions checked with `pnpm view` on 10 Dec 2026.

| Package       | 3.3 major | Pin   | Note                                                                                        |
| ------------- | --------- | ----- | ------------------------------------------------------------------------------------------- |
| `tailwindcss` | 4         | 4.3.5 | Newest 4.x. A dev dependency of `packages/config`, whose test compiles `tailwind/theme.css` |
| `vitest`      |           | 5.1.2 | Newest stable. Same pin as `packages/core` (TG6)                                            |

Supporting packages (approved with the Stage 0 plan): `@vitest/coverage-v8` 5.1.2 (must match
`vitest`), `vite` 8.4.6 (the required peer of `vitest`, newest 8.x). Same pins as TG6.

### Installed in Stage 0 TG8

Versions checked with `pnpm view` on 11 Dec 2026.

| Package              | 3.3 major | Pin    | Note                                                                                                                                                                                                                                       |
| -------------------- | --------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `storybook`          |           | 11.1.0 | Newest stable (no 3.3 major). The plan named 10.x (10.6.9 on 27 Nov); 11.0.0 shipped on 1 Dec. 10.x's webpack builder needs `webpack-dev-middleware` ^6, which fails the high audit gate (GHSA-g84c-rxfj-3j2c); 11.x needs ^8.3 and passes |
| `@storybook/nextjs`  |           | 11.1.0 | Must match `storybook`. The framework the plan names                                                                                                                                                                                       |
| `next`               | 16        | 16.5.3 | A dev dependency of `packages/ui` for `@storybook/nextjs`; the same pin as `apps/web`                                                                                                                                                      |
| `react`, `react-dom` | 19        | 19.3.1 | The same pins as `apps/web`                                                                                                                                                                                                                |

Supporting packages (approved with the Stage 0 plan): `webpack` 5.114.4 (needed by
`@storybook/nextjs`), `@types/react` 19.3.4, `@types/react-dom` 19.3.0.

### Installed in Stage 0 TG9

Versions checked with `pnpm view` on 11 Dec 2026.

| Package                   | 3.3 major | Pin   | Note                                                                                                                                                                                                                             |
| ------------------------- | --------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase CLI (`supabase`) | 2         | 3.8.0 | D1: newest 3.x. A root dev dependency; its postinstall downloads the binary (`onlyBuiltDependencies`). v3 writes `supabase/config.jsonc` (not `config.toml`) and targets the local stack unless `--remote` and `--yes` are given |

### Installed in Stage 0 TG10 (apps/web)

Versions checked with `pnpm view` on 10 Dec 2026.

| Package                     | 3.3 major | Pin    | Note                                                                                                                                                      |
| --------------------------- | --------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next`                      | 16        | 16.5.3 | `next build` uses Turbopack (3.1)                                                                                                                         |
| `react`, `react-dom`        | 19        | 19.3.1 |                                                                                                                                                           |
| `next-intl`                 | 4         | 4.17.5 | One locale, `en`, without i18n routing (4.7). Its message extractor brings `@swc/core` and `@parcel/watcher`, whose install scripts stay blocked (unused) |
| `tailwindcss`               | 4         | 4.3.5  | Same pin as TG7, now also a dev dependency of `apps/web`                                                                                                  |
| `@playwright/test`          |           | 1.66.1 | CI installs the whole Chromium, not its headless shell (`playwright install --with-deps --no-shell chromium`); the nightly run (TG15) adds WebKit         |
| `@axe-core/playwright`      |           | 4.14.1 |                                                                                                                                                           |
| `@next/eslint-plugin-next`  |           | 16.5.3 | D5, ADR-0024: Next.js 16 no longer ships `next lint`                                                                                                      |
| `eslint-plugin-react-hooks` |           | 7.1.1  | D5, ADR-0024: hook rules and the React Compiler rules (PERF-N-010)                                                                                        |

Supporting packages (approved with the Stage 0 plan): `@types/react` 19.3.4, `@types/react-dom`
19.3.0, `babel-plugin-react-compiler` 1.0.0 (PERF-N-010; the compiler is stable in Next.js 16),
`@tailwindcss/postcss` 4.3.5.

The root `package.json` also lists `next` 16.5.3 as a dev dependency, the same pin, only so
Vercel's Next.js builder finds it: the Vercel project builds from the repo root (`vercel.json`),
not from `apps/web`. Bump both together.

### Installed in Stage 0 TG11 (apps/web)

Versions checked with `pnpm view` on 11 Dec 2026.

| Package                 | 3.3 major | Pin     | Note                                                                                           |
| ----------------------- | --------- | ------- | ---------------------------------------------------------------------------------------------- |
| `@supabase/supabase-js` | 2         | 2.121.0 |                                                                                                |
| `@supabase/ssr`         |           | 0.12.7  | Cookie sessions for the proxy, server and browser clients; peer `@supabase/supabase-js` ^2.114 |
| `zod`                   | 4         | 4.6.7   | Environment schemas (SEC-S-002)                                                                |
| `server-only`           |           | 0.0.1   | Named in SEC-S-002: importing `src/lib/env.ts` from client code fails the build                |
| `vitest`                |           | 5.1.2   | Same pin as `packages/core` and `packages/ui`, for the app's unit tests                        |
| `@vitest/coverage-v8`   |           | 5.1.2   | Must match `vitest`; the 70% gate on `src/features` (14.1)                                     |

### Installed in Stage 0 TG14

Versions checked with `pnpm view` on 11 Dec 2026.

| Package          | 3.3 major | Pin     | Note                                                                                             |
| ---------------- | --------- | ------- | ------------------------------------------------------------------------------------------------ |
| `@sentry/nextjs` |           | 11.29.0 | apps/web; peer `next` ^16. Browser client loaded lazily (ADR-0027)                               |
| `@lhci/cli`      |           | 0.18.0  | Root dev dependency; Lighthouse CI on previews and nightly on a local build (`lighthouserc.cjs`) |

### Installed in Stage 1 TG6

Versions checked with `pnpm view` on 12 Dec 2026.

| Package          | 3.3 major | Pin   | Note                                                               |
| ---------------- | --------- | ----- | ------------------------------------------------------------------ |
| `dexie`          | 4         | 4.4.7 | `packages/sync`: the device database (4.4)                         |
| `fake-indexeddb` |           | 6.2.9 | `packages/sync` dev dependency: IndexedDB in Vitest (4.4.10, 14.1) |

`zod` 4.6.7 (above) is now also a dependency of `packages/db` (the synced-row schemas) and
`packages/sync` (checking the RPCs' answers). `dexie-react-hooks` comes with the first screen that
reads Dexie (TG10 or TG11).

### Installed in Stage 1 TG7

Versions checked with `pnpm view` on 12 Dec 2026.

| Package              | 3.3 major | Pin    | Note                                                                      |
| -------------------- | --------- | ------ | ------------------------------------------------------------------------- |
| `@upstash/ratelimit` | 2         | 2.2.4  | `apps/web`: the SEC-S-018 sliding windows (`src/server/services.ts`)      |
| `@upstash/redis`     |           | 1.41.1 | `apps/web`: the REST client `@upstash/ratelimit` stores its counters with |

### Installed in Stage 1 TG9

Versions checked with `pnpm view` on 12 Dec 2026.

| Package                 | 3.3 major | Pin    | Note                                                                                              |
| ----------------------- | --------- | ------ | ------------------------------------------------------------------------------------------------- |
| `@phosphor-icons/react` | 2         | 2.1.10 | `packages/ui`: the only icon set (9.6). Server components import from `@phosphor-icons/react/ssr` |
| `sonner`                | 2         | 2.0.8  | `packages/ui`: the Toast (9.6), unstyled and themed by `components.css`                           |

`@playwright/test` 1.66.1, `@axe-core/playwright` 4.14.1 and `@types/node` 26.6.12 (above) are
now also dev dependencies of `packages/ui`, for the story checks (`packages/ui/e2e/`).
Since Stage 1 TG13 `@playwright/test` 1.66.1 is also a dev dependency of `scripts`, for
`scripts/brand-images.mjs` (the icons and share images). Since Stage 1 TG15 the story checks run
in Playwright's own container image for that version, `mcr.microsoft.com/playwright:v1.66.1-noble`,
pinned by digest in `packages/ui/e2e/in-container.mjs` (TG9's plan: the screenshot baselines come
from one fixed machine, 14.1). Upgrade the image with `@playwright/test`, then remake and review
the baselines.

### Installed in Stage 1 TG8

Versions checked with `pnpm view` on 12 Dec 2026.

| Package                       | 3.3 major | Pin     | Note                                                                                           |
| ----------------------------- | --------- | ------- | ---------------------------------------------------------------------------------------------- |
| `@testing-library/react`      |           | 16.3.3  | `apps/web` dev: the forms' tests (14.1)                                                        |
| `@testing-library/user-event` |           | 14.6.15 | `apps/web` dev: typing and clicking in those tests                                             |
| `jsdom`                       |           | 31.3.0  | `apps/web` dev: the DOM those tests render into, outside 3.3, approved by the Owner (ADR-0030) |

Supporting package: `@testing-library/dom` 10.4.2, the required peer of `@testing-library/react`
(ADR-0030). `@phosphor-icons/react` 2.1.10 (above) is now also a dependency of `apps/web`, for the
Google button's icon; `zod` 4.6.7 (above) is used through `zod/mini` by the auth forms' schemas,
the same package.

### Installed in Stage 1 TG10

Versions checked with `pnpm view` on 12 Dec 2026.

| Package                 | 3.3 major | Pin     | Note                                                        |
| ----------------------- | --------- | ------- | ----------------------------------------------------------- |
| `@tanstack/react-query` | 5         | 5.108.11 | `apps/web`: the query client under `/app` (4.6, PERF-N-008) |

`@attendo/sync` (the workspace package) is now a dependency of `apps/web`; its engine loads in a
chunk of its own after the shell.

### Installed in Stage 2 TG5

Versions checked with `pnpm view` on 24 Dec 2026.

| Package                                | 3.3 major | Pin     | Note                                                                                                  |
| -------------------------------------- | --------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `@tanstack/react-query-persist-client` | 5         | 5.108.11 | `apps/web`: shared data kept on the device (ADR-0008); always the version of `@tanstack/react-query` |

`fake-indexeddb` 6.2.9 (above) is now also a dev dependency of `apps/web`, for the tests of what the
app keeps on the device.

### Installed in Stage 2 TG6

Versions checked with `pnpm view` on 24 Dec 2026.

| Package | 3.3 major | Pin | Note |
| --- | --- | --- | --- |
| `motion` | 12 | 15.0.3 | `packages/ui`: a finger's pull on the sheet (9.6) and on the swipe cards (8.4), MOT-U-009. No 12.x release since 13.0; this table planned 14.x, and 15 is its successor. `LazyMotion`, `domAnimation` and `m.*` are still there (ADR-0013) |
| `@radix-ui/react-dialog` | any | 1.3.8 | `packages/ui`: the sheet's focus, keys and scroll lock |
| `@radix-ui/react-dropdown-menu` | any | 2.3.3 | `packages/ui`: the menu's keys, focus and place |

`jsdom`, `@testing-library/react`, `@testing-library/user-event` and `@testing-library/dom` (above)
are now also dev dependencies of `packages/ui`, for those two (ADR-0030).

### Installed in Stage 2 TG11

Versions checked with `pnpm view` on 28 Dec 2026. The last two build the service worker and never
reach a browser; the Owner approved them with the Stage 2 plan (D1, ADR-0036). `@serwist/next`, which
3.3 lists, isn't needed.

| Package | 3.3 major | Pin | Note |
| --- | --- | --- | --- |
| `serwist` | any | 9.6.0 | `apps/web`: the code of the service worker (4.8) |
| `@serwist/cli` | | 9.6.0 | `apps/web` dev dependency: `serwist.config.ts` calls it from `next build`. Must match `serwist` |
| `esbuild` | | 0.28.2 | `apps/web` dev dependency: what `@serwist/cli` bundles the worker with, and its peer |

### Installed in Stage 2 TG13

| Package | 3.3 major | Pin | Note |
| --- | --- | --- | --- |
| `sharp` | | 0.35.6 | `apps/web` dev dependency: compresses the landing page's pictures, as PERF-N-006 asks (`e2e/landing-pictures.spec.ts`). Next.js brings the same version, so nothing new is installed; keep the two equal |

### Overrides

`overrides` in `pnpm-workspace.yaml` lift a package that no direct dependency can update, or leave
it out. Checked with `pnpm view` on 23 Dec 2026: every version they bring in was released at least
19 days earlier, past the 3-day cooldown. They move only by hand (Dependabot doesn't edit
overrides), and they bring in new majors of the selector stack's helpers: `css-what` 8.1.0,
`nth-check` 3.0.1, `boolbase` 2.0.0, `domhandler` 6.0.1, `domelementtype` 3.0.0 and `dom-serializer`
3.2.0.

| Package | Override | Why | Remove when |
| --- | --- | --- | --- |
| `domutils` | Below 4.1.0 becomes 4.1.2 | 2.8.0 has two high advisories (GHSA-42h4-gpjh-8xhf, GHSA-67qx-9g9r-35qr, published 22 Dec 2026) that fail the audit gate (SEC-S-029). Storybook's webpack builder pulls it through `html-webpack-plugin`, `pretty-error` and `renderkid` 3.0.0, the last release, into `css-select` 4 and `htmlparser2` 6. 4.x is ES modules only, which Node 26 can `require` | Nothing resolves `domutils` below 4.1.0 without it (`pnpm why domutils`): `renderkid`'s `htmlparser2` 6 asks for 2.x too |
| `css-select`, under `renderkid` only | 7.0.0 | `css-select` 4 reads `isTag` from `domutils`, which 4.x no longer exports, so `pretty-error` threw when it rendered an error. 7.0.0 is built on `domutils` 4 and keeps the `compile` and `is` that `renderkid` calls: `pretty-error` renders again, and Storybook builds. The `domutils` row applies to every package, so a future dependency on `css-select` 5 or 6 would fail the same way (`adapter.isTag is not a function`) and needs a row like this one | With the row above |
| `html-minifier-terser`, under `html-webpack-plugin` only | Left out (`-`) | Every release, 8.0.0 the last, has two high advisories without a fix (GHSA-8hjf-fpv2-qp3w and GHSA-fqqw-8w82-9whr, in GitHub's database since 30 Dec 2026) that fail the audit gate (SEC-S-029). Storybook's webpack builder has `html-webpack-plugin` minify its one page with it: `packages/ui/.storybook/main.js` switches that off, and nothing else asks for the package | `html-webpack-plugin` brings a fixed release, or none |

### CI tools

| Tool                             | Pin                                                                                                                                                                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `actions/checkout`               | v7.0.1, `3d3c42e5aac5ba805825da76410c181273ba90b1`                                                                                                                                                                                                                                                                      |
| `pnpm/action-setup`              | v6.1.1, `73e46992e05b19abd31f2f3c20e0e7370d762115`                                                                                                                                                                                                                                                                      |
| `actions/setup-node`             | v7.2.0, `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (Dependabot, #34)                                                                                                                                                                                                                                                    |
| gitleaks                         | 8.30.1, linux x64 tarball SHA-256 `551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`                                                                                                                                                                                                                    |
| `actions/cache`                  | v6.1.0, `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` (Turbo's cache)                                                                                                                                                                                                                                                      |
| `actions/upload-artifact`        | v7.0.2, `cf430e030ddbb5b0abf93d22962f4752f3646cd9` (Playwright traces)                                                                                                                                                                                                                                                  |
| Semgrep                          | 1.189.0, from PyPI with `pipx`                                                                                                                                                                                                                                                                                          |
| OSV-Scanner                      | v2.7.1, `go install`, module hash `h1:U7tpL4Gjajxb/laKd9Is1YswSZVu/mbLhReVlUpi57g=`                                                                                                                                                                                                                                     |
| age (backup, TG16)               | 1.4.0, linux amd64 tarball SHA-256 `63d2f666efd5456eff86c956449ecb322f2b6eb6c5a5af4714ebb318650867cd`                                                                                                                                                                                                                   |
| PostgreSQL client (backup, TG16) | Major = the server's major (16.4), read at run time. Minor = the PostgreSQL apt repository's current release for that major: the repository keeps no older ones, so a fixed minor would break the weekly backup at the next release. apt checks the repository's signature, and each run logs the exact package version |

### Planned majors (pinned when added)

| Package                      | 3.3 major | Planned                 | Note                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------- | --------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `web-push` 3, `nodemailer` 7 |           | decided when first used | Both majors look unmaintained                                                                                                                                                                                                                                                                                                                         |

## Consequences

- Builds are reproducible, and a version only changes through a reviewed pull request
  (Dependabot from TG15: `.github/dependabot.yml`, weekly on Mondays, minor and patch grouped,
  each major on its own, and a 3-day cooldown so a hijacked release is usually pulled before it
  is proposed; security updates skip the wait). Bump the root `next` with `apps/web`'s: one
  Dependabot pull request covers the whole workspace, so both move together. Dependabot doesn't
  edit this file, and the build thread pushes only to its own branch, so the next build pull
  request after a Dependabot merge updates the pins listed here; the list never lags `main` by
  more than one pull request. Dependabot capitalises its titles ("Bump ..."), which commitlint
  refuses: lowercase the title before merging, and Dependabot then follows the style of its last
  merged commit.
- A "Versions checked" date above is the first install's; Dependabot has moved pins since, the last
  time on 30 Dec 2026 (#114).
- `@playwright/test` comes in a Dependabot pull request of its own, which stays red: the story
  checks need the matching image (`packages/ui/e2e/in-container.mjs`). The next build pull request
  moves both, and Dependabot then closes its own. In one group with the rest it held up Next.js's
  security release of 15 Dec 2026 (#70).
- Moving past a table major needs a line here with the reason.
- Pinning means updates don't arrive on their own: Dependabot and the nightly audit (`pnpm audit`
  and OSV-Scanner in `nightly.yml`) catch them.

## Alternatives considered

- Caret ranges with the lockfile only: the lockfile pins installs, but a fresh `pnpm add` or a
  lockfile regeneration can still move versions silently.
- Keeping the 3.3 majors for ESLint and TypeScript: both are past their last release, so they'd
  miss security and bug fixes.
