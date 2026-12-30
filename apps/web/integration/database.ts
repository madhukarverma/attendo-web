import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

// The local database as its owner, for what no student can do or see: a suspension, a staff role,
// a term that isn't published yet, and what row level security hides.

const run = promisify(execFile);

interface Answer<Row> {
  rows?: Row[];
  error?: { message: string };
}

/**
 * Runs one statement on the local stack, never on another project, and gives its rows: a change
 * needs `returning`.
 */
export async function asOwner<Row>(statement: string): Promise<Row[]> {
  const { stdout } = await run('pnpm', ['exec', 'supabase', 'db', 'query', statement], {
    cwd: fileURLToPath(new URL('../../..', import.meta.url)),
  }).catch((error: unknown) => error as { stdout: string });
  const { rows, error } = JSON.parse(stdout) as Answer<Row>;
  if (rows === undefined) throw new Error(error?.message ?? stdout);
  return rows;
}
