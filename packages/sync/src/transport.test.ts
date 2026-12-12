import { describe, expect, test } from 'vitest';
import { subjectInput } from './test-support/rows';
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
    expect(await createRpcTransport(rpc).push([op])).toEqual(results);
    expect(calls).toEqual([{ fn: 'sync_push', args: { ops: [op] } }]);
  });

  test('pull calls sync_pull with the cursor and limit and reads max_seq', async () => {
    const page = { rows: [{ table: 'subjects', row: { id: 'x' } }], max_seq: 12 };
    const { rpc, calls } = client({ data: page, error: null });
    expect(await createRpcTransport(rpc).pull(5, 500)).toEqual({ rows: page.rows, maxSeq: 12 });
    expect(calls).toEqual([{ fn: 'sync_pull', args: { p_since_seq: 5, p_limit: 500 } }]);
  });

  test('an op ID that is not a string is matched to no entry', async () => {
    const { rpc } = client({ data: [{ opId: null, status: 'rejected' }], error: null });
    expect(await createRpcTransport(rpc).push([op])).toEqual([{ opId: '', status: 'rejected' }]);
  });

  test.each([
    ['PGRST301', 'SYNC-202'],
    ['PGRST303', 'SYNC-202'],
    ['42501', 'SYNC-202'],
    ['22023', 'SYNC-201'],
    [undefined, 'SYNC-201'],
  ])('a server error %s becomes %s', async (code, expected) => {
    const { rpc } = client({ data: null, error: { code, message: 'refused' } });
    await expect(createRpcTransport(rpc).pull(0, 500)).rejects.toMatchObject({ code: expected });
  });

  test('a network failure is SYNC-201', async () => {
    const { rpc } = client(new TypeError('Failed to fetch'));
    await expect(createRpcTransport(rpc).push([op])).rejects.toEqual(
      new TransportError('SYNC-201', 'sync_push could not reach the server'),
    );
  });

  test('an answer of the wrong shape is SYNC-201', async () => {
    const push = client({ data: { applied: true }, error: null });
    await expect(createRpcTransport(push.rpc).push([op])).rejects.toMatchObject({
      code: 'SYNC-201',
    });
    const pull = client({ data: { rows: [], max_seq: -1 }, error: null });
    await expect(createRpcTransport(pull.rpc).pull(0, 500)).rejects.toMatchObject({
      code: 'SYNC-201',
    });
  });
});
