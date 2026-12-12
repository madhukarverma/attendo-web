// Disk side of the generator: reads seed/, compares with and writes supabase/seed/.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadPack } from './pack.ts';
import { GENERATED_MARK, renderPack, type SeedFile } from './render.ts';

export const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');
export const SEED_DIR = path.join(REPO_ROOT, 'seed');
export const OUT_DIR = path.join(REPO_ROOT, 'supabase', 'seed');

/** Builds the SQL files from the CSVs in seedDir. Throws a SeedError on invalid data. */
export function buildSeedFiles(seedDir: string = SEED_DIR): SeedFile[] {
  return renderPack(loadPack((file) => readFileSync(path.join(seedDir, file), 'utf8')));
}

function sqlFilesOnDisk(outDir: string): { generated: string[]; unmarked: string[] } {
  const generated: string[] = [];
  const unmarked: string[] = [];
  if (!existsSync(outDir)) return { generated, unmarked };
  for (const name of readdirSync(outDir).sort()) {
    if (!name.endsWith('.sql')) continue;
    const marked = readFileSync(path.join(outDir, name), 'utf8').startsWith(GENERATED_MARK);
    (marked ? generated : unmarked).push(name);
  }
  return { generated, unmarked };
}

export interface Drift {
  /** Files that are missing or differ from what the CSVs produce. */
  stale: string[];
  /** Generated files on disk that the CSVs no longer produce. */
  extra: string[];
  /**
   * SQL files the generator didn't write. CI and db-staging apply every .sql file in the folder,
   * so a hand-written one would reach staging unchecked; the check fails on it, and writing
   * leaves it for a person to move into a migration.
   */
  unmarked: string[];
}

export function findDrift(files: readonly SeedFile[], outDir: string = OUT_DIR): Drift {
  const stale = files
    .filter((file) => {
      const target = path.join(outDir, file.name);
      return !existsSync(target) || readFileSync(target, 'utf8') !== file.sql;
    })
    .map((file) => file.name);
  const names = new Set(files.map((file) => file.name));
  const onDisk = sqlFilesOnDisk(outDir);
  const extra = onDisk.generated.filter((name) => !names.has(name));
  const unmarked = onDisk.unmarked.filter((name) => !names.has(name));
  return { stale, extra, unmarked };
}

/** Writes the files and removes generated files the CSVs no longer produce; keeps unmarked ones. */
export function writeSeedFiles(files: readonly SeedFile[], outDir: string = OUT_DIR): Drift {
  const drift = findDrift(files, outDir);
  mkdirSync(outDir, { recursive: true });
  for (const file of files) {
    if (drift.stale.includes(file.name)) writeFileSync(path.join(outDir, file.name), file.sql);
  }
  for (const name of drift.extra) rmSync(path.join(outDir, name));
  return drift;
}
