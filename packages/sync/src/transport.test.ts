import { describe, expect, test } from 'vitest';
import { subjectInput, USER } from './test-support/rows';
import { createRpcTransport, TransportError, type RpcClient } from './transport';

function client(answer: Awaited<ReturnType<RpcClient['rpc']>> | Error) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc: RpcClient = {
    rpc(fn, args) {
      calls.push({ fn, args });
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
  return { rpc, calls };
}

const SESSION = { userId: USER, sessionUserId: () => USER };
const OTHER_USER = '0190d6a2-0000-7000-8000-0000000000b2';

const op = {
  opId: '0190d6a2-2222-7000-8000-000000000001',
  table: 'subjects',
  op: 'upsert' as const,
  row: { ...subjectInput(), client_updated_at: '2026-09-15T03:30:00.000Z' },
};

describe('4.4.5 and 4.4.6 the RPC transport', () => {
  test('push calls sync_push with the ops and returns its results', async () => {
    const results = [{ opId: op.opId, status: 'rejected', code: 'SYNC-203' }];
    const { rpc, calls } = client({ data: results, error: null });
    expect(await createRpcTransport(rpc, SESSION).push([op])).toEqual(results);
    expect(calls).toEqual([{ fn: 'sync_push', args: { ops: [op] } }]);
  });

  test('pull calls sync_pull with the cursor and limit and reads max_seq', async () => {
    const page = { rows: [{ table: 'subjects', row: { id: 'x', user_id: USER } }], max_seq: 12 };
    const { rpc, calls } = client({ data: page, error: null });
    expect(await createRpcTransport(rpc, SESSION).pull(5, 500)).toEqual({
      rows: page.rows,
      maxSeq: 12,
    });
    expect(calls).toEqual([{ fn: 'sync_pull', args: { p_since_seq: 5, p_limit: 500 } }]);
  });

  test('an op ID that is not a string is matched to no entry', async () => {
    const { rpc } = client({ data: [{ opId: null, status: 'rejected' }], error: null });
    expect(await createRpcTransport(rpc, SESSION).push([op])).toEqual([
      { opId: '', status: 'rejected' },
    ]);
  });

  test.each([
    ['PGRST301', 'SYNC-202'],
    ['PGRST303', 'SYNC-202'],
    ['22023', 'SYNC-201'],
    [undefined, 'SYNC-201'],
  ])('a server error %s becomes %s', async (code, expected) => {
    const { rpc } = client({ data: null, error: { code, message: 'refused' } });
    await expect(createRpcTransport(rpc, SESSION).pull(0, 500)).rejects.toMatchObject({
      code: expected,
    });
  });

  test.each([
    ['still there: only its refresh failed', USER, 'SYNC-201'],
    ['gone', null, 'SYNC-202'],
    ["another student's now", OTHER_USER, 'SYNC-202'],
  ])('a request that went without a user, the session %s', async (_label, after, expected) => {
    const { rpc } = client({ data: null, error: { code: '42501', message: 'not signed in' } });
    // Whose session the browser holds before the request, and after it.
    const seen = [USER, after];
    const session = { userId: USER, sessionUserId: () => seen.shift() ?? null };
    await expect(createRpcTransport(rpc, session).push([op])).rejects.toMatchObject({
      code: expected,
    });
  });

  test('a network failure is SYNC-201', async () => {
    const { rpc } = client(new TypeError('Failed to fetch'));
    await expect(createRpcTransport(rpc, SESSION).push([op])).rejects.toEqual(
      new TransportError('SYNC-201', 'sync_push could not reach the server'),
    );
  });

  test.each([
    ["another student's session", OTHER_USER],
    ['no session', null],
  ])('4.4.9 with %s nothing is sent or asked for (SYNC-202)', async (_label, signedIn) => {
    const { rpc, calls } = client({ data: [], error: null });
    const transport = createRpcTransport(rpc, { userId: USER, sessionUserId: () => signedIn });
    await expect(transport.push([op])).rejects.toMatchObject({ code: 'SYNC-202' });
    await expect(transport.pull(0, 500)).rejects.toMatchObject({ code: 'SYNC-202' });
    expect(calls).toHaveLength(0);
  });

  test("4.4.9 an answer with another student's rows is refused whole (SYNC-202)", async () => {
    const rows = [USER, OTHER_USER].map((user_id) => ({ table: 'subjects', row: { user_id } }));
    const { rpc } = client({ data: { rows, max_seq: 9 }, error: null });
    await expect(createRpcTransport(rpc, SESSION).pull(0, 500)).rejects.toMatchObject({
      code: 'SYNC-202',
    });
  });

  test('a row that names no student does not stop the pull of the others', async () => {
    const rows = [
      { table: 'notices', row: { id: 'n1' } },
      { table: 'notices', row: { id: 'n2', user_id: null } },
      { table: 'subjects', row: { user_id: USER } },
    ];
    const { rpc } = client({ data: { rows, max_seq: 9 }, error: null });
    expect(await createRpcTransport(rpc, SESSION).pull(0, 500)).toEqual({ rows, maxSeq: 9 });
  });

  test('an answer of the wrong shape is SYNC-201', async () => {
    const push = client({ data: { applied: true }, error: null });
    await expect(createRpcTransport(push.rpc, SESSION).push([op])).rejects.toMatchObject({
      code: 'SYNC-201',
    });
    const pull = client({ data: { rows: [], max_seq: -1 }, error: null });
    await expect(createRpcTransport(pull.rpc, SESSION).pull(0, 500)).rejects.toMatchObject({
      code: 'SYNC-201',
    });
  });
});
