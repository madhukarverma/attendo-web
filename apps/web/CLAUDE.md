# apps/web

The Next.js 16 app (App Router, Turbopack, React 19 with the React Compiler). Stage 0 has only
placeholder pages: every route in spec 4.3 renders one h1 and a "coming soon" line.

| File or folder | What's inside | Open it when |
|---|---|---|
| `src/app/layout.tsx` | Root layout: `lang="en-IN"`, Bricolage Grotesque (`--font-bricolage`), the skip link, title template | Fonts, `<html>` attributes, site-wide metadata |
| `src/app/globals.css` | Tailwind 4 entry, design tokens and theme imports, the skip link | Global styles |
| `src/app/(public)/` | `/`, `/about`, `/privacy`, `/terms`, `/help`, `/help/errors/[code]`, `/changelog`, `/offline` | Public pages (PUB) |
| `src/app/(auth)/` | Sign-in screens, `/welcome`, `/onboarding` and the `/auth/callback` route handler | Auth or onboarding (Stage 1) |
| `src/app/app/` | The app shell (`layout.tsx`) and every `/app/*` page | Student features (Stages 2 to 9) |
| `src/app/console/` | The staff console, never indexed | Console (Stages 4 and 9) |
| `src/app/not-found.tsx` | The 404 page for every unknown path | 404 copy or layout |
| `src/app/_components/placeholder.tsx` | The shared placeholder page; replace a route's two lines when its feature arrives | Replacing a placeholder |
| `src/lib/i18n/` | next-intl request config (one locale, `en-IN`, time zone Asia/Kolkata) and typed message keys | Adding a locale setting or message typing |
| `messages/en.json` | Every user-facing string, keyed by feature (spec 4.7). No em dashes | Any copy change |
| `e2e/` | Playwright: `smoke.spec.ts` (`@smoke`: home, 404, axe in both themes, console errors), `routes.ts` (one URL per 4.3 page) | Adding a page (add it to `routes.ts`), an end-to-end test |
| `.env.example` | Every 20.1 variable name, empty, with what it is and where it's set | Adding or reading an env var |
| `next.config.ts` | React Compiler, typed routes, no `x-powered-by`, next-intl plugin | Build settings |

## Deploying

Vercel builds this app from the repo root (the project was imported with root `./`): the root
`vercel.json` sets the Next.js preset, installs with pnpm 10.34.9, runs `next build` here and reads
`apps/web/.next`. Vercel's Next.js builder looks for `next` from the root, so the root
`package.json` also lists `next` (same pin; knip ignores it there). Region `bom1` (Mumbai). Why:
ADR-0025 (`docs/adr/0025-vercel-root-build.md`).

## Rules for this app

- Strings come from `messages/en.json` through next-intl (`getTranslations` on the server). No
  string concatenation for sentences: use ICU placeholders.
- Format numbers and dates with `Intl` in `en-IN` (spec 4.7), tabular figures in tables.
- Exactly one h1 per page (9.3). Every page has `<main id="main">` for the skip link.
- Styles use the token utilities only (`bg-paper`, `text-ink-2`, `text-h1 font-display`, `p-4`);
  Tailwind's default scales are removed. The list is in `packages/ui/CLAUDE.md`.
- Themes: tokens follow the device; `<html data-theme="dark">` forces Dark (SET-F-010, Stage 1).
- Typed routes are on: `Link href` and `redirect` only accept real paths.
- No `useMemo`, `useCallback` or `memo` by hand: the React Compiler does it (PERF-N-010).

## Commands (from this folder)

- `pnpm dev` (http://localhost:3000; `pnpm dev` at the repo root does the same), `pnpm build`,
  `pnpm start`, `pnpm lint` (runs `next typegen` first, so the typed `PageProps` exist),
  `pnpm typecheck`.
- `pnpm build && pnpm test:smoke`: the smoke set on `next start` (port 3100). Where Playwright
  can't download browsers, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium. On the
  Owner's Windows PC, set `PLAYWRIGHT_BROWSERS_PATH` to a folder on `D:` before
  `playwright install`, so the browsers don't fill `C:`.
