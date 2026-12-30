// The engine's view of the server: sync_push and sync_pull (spec 4.4.5, 4.4.6). The app passes a
// transport built on its Supabase client; tests pass a fake server with the same rules.
import { cleanText } from '@attendo/core';
import { z } from 'zod';
import type { OutboxOp } from './db';
import type { SyncRow } from './tables';

export interface PushOp {
  opId: string;
  table: string;
  op: OutboxOp;
  row: SyncRow;
}

export type PushStatus = 'applied' | 'stale' | 'rejected';

export interface PushResult {
  opId: string;
  status: PushStatus;
  code?: string;
}

export interface PulledRow {
  table: string;
  row: Record<string, unknown>;
}

export interface PullPage {
  rows: PulledRow[];
  maxSeq: number;
}

export interface SyncTransport {
  push(ops: PushOp[]): Promise<PushResult[]>;
  pull(sinceSeq: number, limit: number): Promise<PullPage>;
}

/** SYNC-201: the server couldn't be reached or failed. SYNC-202: the session has expired. */
export type TransportCode = 'SYNC-201' | 'SYNC-202';

export class TransportError extends Error {
  readonly code: TransportCode;

  constructor(code: TransportCode, message: string) {
    super(message);
    this.name = 'TransportError';
    this.code = code;
  }
}

/** The server can't read what a call brought, so the same call would only be refused again. */
class UnreadableCall extends TransportError {
  constructor(message: string) {
    super('SYNC-201', message);
  }
}

/** The part of a Supabase client the transport needs: `rpc()` and its `{ data, error }` answer. */
export interface RpcClient {
  rpc(
    fn: 'sync_push' | 'sync_pull',
    args: Record<string, unknown>,
  ): PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>;
}

// PostgREST answers a bad or missing JWT with PGRST301 and PGRST302, an expired one (a failed
// claims check) with PGRST303.
const SESSION_CODES = new Set(['PGRST301', 'PGRST302', 'PGRST303']);

/** Postgres's answer to a request without a user. */
const NO_USER = '42501';

/**
 * The answers that are about what was sent: PostgREST's to a body that isn't JSON, and Postgres's
 * class of errors in data. Any other may be the server's own fault, and pass.
 */
const UNREADABLE = /^(?:PGRST102|22\w{3})$/u;

const pushResultsSchema = z.array(
  z.object({
    // A malformed op is echoed with whatever ID it carried; only string IDs match an entry.
    opId: z.unknown().transform((value) => (typeof value === 'string' ? value : '')),
    status: z.enum(['applied', 'stale', 'rejected']),
    code: z.string().optional(),
  }),
);

const pullPageSchema = z.object({
  rows: z.array(z.object({ table: z.string(), row: z.record(z.string(), z.unknown()) })),
  max_seq: z.int().nonnegative(),
});

/**
 * Whose rows a transport carries. A session can end without a sign-out, and another student can
 * then sign in on the same browser: their session must not send this student's changes, or fill
 * this student's database with their own.
 */
export interface TransportSession {
  /** The student whose device database this is. */
  userId: string;
  /** The student of the browser's session now, or null without one. */
  sessionUserId: () => string | null;
}

async function call(
  client: RpcClient,
  { userId, sessionUserId }: TransportSession,
  fn: 'sync_push' | 'sync_pull',
  args: Record<string, unknown>,
) {
  if (sessionUserId() !== userId) {
    throw new TransportError('SYNC-202', `${fn} needs the session of the database's student`);
  }
  let answer: Awaited<ReturnType<RpcClient['rpc']>>;
  try {
    answer = await client.rpc(fn, args);
  } catch {
    // fetch() rejects when the network is down.
    throw new TransportError('SYNC-201', `${fn} could not reach the server`);
  }
  if (answer.error) {
    const { code: reason = 'no code' } = answer.error;
    const message = `${fn} failed: ${reason}`;
    if (UNREADABLE.test(reason)) throw new UnreadableCall(message);
    // While the browser still holds the session, a request without a user means only that the
    // session couldn't be refreshed just now, as on a weak connection: the next run tries again.
    const ended = SESSION_CODES.has(reason) || (reason === NO_USER && sessionUserId() !== userId);
    throw new TransportError(ended ? 'SYNC-202' : 'SYNC-201', message);
  }
  return answer.data;
}

/**
 * Sends the changes, oldest first. One that the server can't even read has it refuse the whole call,
 * the marks behind it too, however often it goes. So such a call goes again in halves until that
 * change stands alone: then it alone is refused (SYNC-203), and the others get their answers.
 */
async function pushOps(
  client: RpcClient,
  session: TransportSession,
  ops: PushOp[],
): Promise<PushResult[]> {
  let answer: unknown;
  try {
    answer = await call(client, session, 'sync_push', { ops });
  } catch (error) {
    if (!(error instanceof UnreadableCall)) throw error;
    if (ops.length <= 1) return ops.map(({ opId }) => ({ opId, status: 'rejected' }));
    const half = Math.ceil(ops.length / 2);
    const older = await pushOps(client, session, ops.slice(0, half));
    return [...older, ...(await pushOps(client, session, ops.slice(half)))];
  }
  const parsed = pushResultsSchema.safeParse(answer);
  if (!parsed.success) throw new TransportError('SYNC-201', 'sync_push sent an unexpected answer');
  return parsed.data;
}

/** A change can wait here with text that the server can't keep: release 0.1.1 let it in. */
function cleanOps(ops: PushOp[]): PushOp[] {
  return JSON.parse(JSON.stringify(ops), (_key, value: unknown) =>
    typeof value === 'string' ? cleanText(value) : value,
  ) as PushOp[];
}

export function createRpcTransport(client: RpcClient, session: TransportSession): SyncTransport {
  return {
    push: (ops) => pushOps(client, session, cleanOps(ops)),
    async pull(sinceSeq, limit) {
      const parsed = pullPageSchema.safeParse(
        await call(client, session, 'sync_pull', { p_since_seq: sinceSeq, p_limit: limit }),
      );
      if (!parsed.success)
        throw new TransportError('SYNC-201', 'sync_pull sent an unexpected answer');
      const { rows, max_seq: maxSeq } = parsed.data;
      // The session changed between the check and the answer. (A row that names no student isn't
      // anyone's: pull.ts skips it.)
      const isForeign = (owner: unknown) => typeof owner === 'string' && owner !== session.userId;
      if (rows.some(({ row }) => isForeign(row.user_id)))
        throw new TransportError('SYNC-202', 'sync_pull sent rows of another student');
      return { rows, maxSeq };
    },
  };
}
