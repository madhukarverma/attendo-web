// Generates supabase/seed/*.sql from the college pack CSVs in seed/ (spec 6.9).
//   pnpm seed:generate                       write the files
//   pnpm --filter @attendo/scripts seed:check  exit 1 when the committed files are out of date
import path from 'node:path';
import { formatProblem, SeedError } from './seed/csv.ts';
import { buildSeedFiles, findDrift, OUT_DIR, REPO_ROOT, writeSeedFiles } from './seed/files.ts';

function relative(name: string): string {
  return path.relative(REPO_ROOT, path.join(OUT_DIR, name));
}

function main(args: readonly string[]): number {
  const check = args.includes('--check');
  let files;
  try {
    files = buildSeedFiles();
  } catch (error) {
    if (error instanceof SeedError) {
      process.stderr.write(`${error.problems.map(formatProblem).join('\n')}\n`);
      return 1;
    }
    throw error;
  }

  if (check) {
    const { stale, extra } = findDrift(files);
    if (stale.length === 0 && extra.length === 0) {
      process.stdout.write(`Seed SQL is up to date (${String(files.length)} files).\n`);
      return 0;
    }
    for (const name of stale) process.stderr.write(`Out of date: ${relative(name)}\n`);
    for (const name of extra) process.stderr.write(`No longer generated: ${relative(name)}\n`);
    process.stderr.write('Run `pnpm seed:generate` and commit the result.\n');
    return 1;
  }

  const { stale, extra } = writeSeedFiles(files);
  for (const name of stale) process.stdout.write(`Wrote ${relative(name)}\n`);
  for (const name of extra) process.stdout.write(`Removed ${relative(name)}\n`);
  if (stale.length === 0 && extra.length === 0) {
    process.stdout.write(`Seed SQL is up to date (${String(files.length)} files).\n`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
