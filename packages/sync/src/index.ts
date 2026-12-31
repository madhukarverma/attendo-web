// The public entry of @attendo/sync (spec 4.2, 4.4): the offline engine for personal data.
export { databaseName, openSyncDatabase, SyncDatabase } from './db';
export type { DeadEntry, OutboxEntry, OutboxOp } from './db';
export { browserEnvironment, createSyncEngine, PUSH_DELAY_MS, SYNC_INTERVAL_MS } from './engine';
export type { SyncEngine, SyncEngineOptions, SyncEnvironment, SyncSnapshot } from './engine';
export type { RowInput } from './local-write';
export { outboxCounts, retryDeadEntries } from './outbox';
export { hasPulled, PULL_PAGE_SIZE } from './pull';
export { MAX_ATTEMPTS, PUSH_BATCH_SIZE } from './push';
export { createSharedCopy, SHARED_COPY_DELAY_MS } from './shared-copy';
export type { SharedCopy } from './shared-copy';
export { clearLocalData, prepareSignOut, UnsyncedError } from './sign-out';
export type { SignOutCheck } from './sign-out';
export { syncChip } from './status';
export type { SyncChip } from './status';
export { isSyncTable, SYNC_TABLES } from './tables';
export type { SyncRow, SyncRows, SyncTable } from './tables';
export { createRpcTransport, TransportError } from './transport';
export type {
  PulledRow,
  PullPage,
  PushOp,
  PushResult,
  PushStatus,
  RpcClient,
  SyncTransport,
  TransportCode,
  TransportSession,
} from './transport';
export { SYNC_VERSION } from './version';
export { watchMeta, watchRow, watchRows } from './watch';
