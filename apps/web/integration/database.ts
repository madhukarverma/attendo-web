import { spawnSync } from 'node:child_process';

// The local database as its owner, for what no student can do or see: a suspension, a term that
// isn't published yet, the list of tables.

/** The local stack's database (`project_id` in supabase/config.jsonc), so never another project. */
const CONTAINER = 'supabase_db_attendo-web';

const PSQL = ['psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qAt'];

/**
 * Runs SQL with psql in the database's own container, and gives each row's one column, a JSON
 * value. The values go in as psql's variables, quoted there: `:'email'` is `values.email`.
 */
export function asOwner<Row>(sql: string, values: Record<string, string> = {}): Row[] {
  const variables = Object.entries(values).flatMap(([name, value]) => ['-v', `${name}=${value}`]);
  const { status, stdout, stderr, error } = spawnSync(
    'docker',
    ['exec', '-i', CONTAINER, ...PSQL, ...variables],
    { input: sql, encoding: 'utf8' },
  );
  if (status !== 0) throw error ?? new Error(stderr);
  return stdout
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as Row);
}
