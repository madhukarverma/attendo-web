// Vitest stand-in for the `server-only` marker (vitest.config.ts aliases it here). The real
// package throws outside a React Server build; in unit tests the modules run on Node directly.
export {};
