import 'server-only';
import { parseServerEnv } from './env-schema';

// SEC-S-002: server-only variables, checked once at start-up (instrumentation.ts) and on first
// import. Importing this file from client code fails the build (`server-only`).
export const serverEnv = parseServerEnv(process.env, (message) => {
  process.emitWarning(message);
});
