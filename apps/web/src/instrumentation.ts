// Runs once when a server instance starts (Next.js instrumentation). SEC-S-002: a missing or
// malformed variable stops the server here, with the variable's name, instead of failing later.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./lib/env');
    await import('./lib/public-env');
  }
}
