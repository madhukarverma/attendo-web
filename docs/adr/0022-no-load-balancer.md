# ADR-0022: No load balancer or server management

- Status: Accepted
- Date: 2026-12-10

## Context

Attendo launches for one batch and may grow to a few thousand students (the minute job targets
2,000 users in under 10 seconds, NTF-F-004). It has no operations team and no budget
(ADR-0002). Spec 13.3 says a load balancer and server management aren't needed at this scale and
asks for an ADR.

## Decision

- Attendo runs no servers, virtual machines, containers or load balancers of its own.
- Vercel serves static pages from its CDN and runs server code as functions in `bom1`, scaling
  them on demand (ADR-0004).
- Supabase runs Postgres, Auth and Storage (ADR-0005). Server-side queries use the Supabase
  connection pooler in transaction mode (PERF-N-012).
- Performance work goes into the techniques in 13.2 (static pages, caching, code splitting,
  indexes, no N+1 queries), not into infrastructure.

## Consequences

- Nothing to patch, scale or monitor at the operating-system level, and no cost.
- Capacity is bounded by the free tiers, not by servers: OPS-N-006 watches the limits and the
  Agent stops and asks the Owner before any limit is reached (0.5).
- Function cold starts and the Free database size are outside our control; the budgets in 13.1
  are measured on the real platform (Lighthouse CI, Web Vitals).
- Serverless functions can open many database connections at once, so the pooler is required for
  server-side queries.
- Leaving Vercel or Supabase would be real work, though both use open technology (Next.js,
  Postgres) that runs elsewhere.

## Alternatives considered

- A VPS or container platform behind a load balancer: costs money or a card, and needs someone to
  run it.
- Kubernetes: far beyond the needs of one batch.
