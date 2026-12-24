/**
 * Which synced tables and columns this version of the app knows: one more whenever a release adds
 * one (db.ts). What belongs to one such version carries its number: the pull cursor, and the lock
 * under which its tabs share one engine. A tab still on an older release skips what it doesn't know,
 * so it can't sync for this one.
 */
export const SYNC_VERSION = 2;
