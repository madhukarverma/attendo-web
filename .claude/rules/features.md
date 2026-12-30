---
paths:
  - 'apps/web/src/features/**'
---

# Feature modules (apps/web/src/features)

- Shape (4.5): `components/`, `hooks/`, `server/` (server actions), `queries.ts`, `schemas.ts`,
  and `index.ts`, the only public entry. Module names are the 4.5 list. `index.ts` exports only
  what routes or other modules use: knip fails on an export nobody imports.
- Imports: `packages/*` and other features through their `index.ts` only (4.5). Route files in
  `app/` compose features and hold no business logic. Boundaries lint enforces it.
- Data (4.6): the browser uses supabase-js with the user's session; RLS decides. Personal data
  goes through `packages/sync`. Multi-step writes, and writes that touch another user, call an
  RPC. Never import `server/internal` or the service-role key (0.4 rule 4).
- Shared data is read with TanStack Query, whose data the device keeps until sign-out (ADR-0008):
  fresh for 60 seconds, or 24 hours for the college's rows (PERF-N-008). Show data a query already
  has, also after a refresh failed. A query's data that changes shape takes one more on `SHAPE` in
  `src/lib/sync/shared-data.ts`.
- Validate every input with the `schemas.ts` Zod schema on the client and again in the server
  action (4.6). Check permission on the server, not only in the UI (15.6).
- Strings live in `apps/web/messages/en.json`, keyed `feature.area.key`, as ICU messages with
  placeholders; no sentence concatenation (4.7). Format numbers and dates with `Intl` in `en-IN`.
- Copy (0.4 rule 7, 20.2): no em dashes, no emoji used as an icon, no stack traces.
- States (9.12): every list or screen has loading (skeleton), empty, error and content.
- Without a connection a page of the app opens from one kept copy, whatever its address (4.8,
  ADR-0036). So what it draws first reads its `?…` only through `src/lib/use-address-param.ts`, and
  the server puts nothing of the student's but their ID into a page on the list in
  `src/lib/pwa/kept-pages.ts`. The device doesn't keep an `.avif` picture for it: those are for
  public pages.
- Errors show `{message} ({CODE})` with a section 17 code and `errors.<CODE>` in en.json. A new
  code also needs its help page (`/help/errors/<CODE>`). Only a form's own check, where nothing was
  sent or saved yet, has no code: its words say what to put right (ADR-0018).
- Accessibility (15.6): keyboard reachable, visible focus, labels, contrast, motion follows the
  user's mode (9.8).
- Never auto-mark attendance (0.4 rule 8). Never notify without opt-in for that kind (rule 9).
  Never log personal data (rule 10).
- Tests name their IDs, with allow and deny cases for permissions; features keep 70% coverage
  (14.1).
