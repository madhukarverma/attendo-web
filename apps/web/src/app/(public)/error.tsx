'use client';
// The public pages' 500 (PUB-F-002): the error code, "Try again" and a way home.
// The one route that imports a module's file instead of its index.ts (4.5): an error boundary is a
// client module, and the index also exports server-only code.
export { PublicError as default } from '../../features/public-site/components/public-error';
