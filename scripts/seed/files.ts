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

function generatedFilesOnDisk(outDir: string): string[] {
  if (!existsSync(outDir)) return [];
  return readdirSync(outDir)
    .filter((name) => name.endsWith('.sql'))
    .filter((name) => readFileSync(path.join(outDir, name), 'utf8').startsWith(GENERATED_MARK))
    .sort();
}

export interface Drift {
  /** Files that are missing or differ from what the CSVs produce. */
  stale: string[];
  /** Generated files on disk that the CSVs no longer produce. */
  extra: string[];
}

export function findDrift(files: readonly SeedFile[], outDir: string = OUT_DIR): Drift {
  const stale = files
    .filter((file) => {
      const target = path.join(outDir, file.name);
      return !existsSync(target) || readFileSync(target, 'utf8') !== file.sql;
    })
    .map((file) => file.name);
  const names = new Set(files.map((file) => file.name));
  const extra = generatedFilesOnDisk(outDir).filter((name) => !names.has(name));
  return { stale, extra };
}

/** Writes the files and removes generated files the CSVs no longer produce. */
export function writeSeedFiles(files: readonly SeedFile[], outDir: string = OUT_DIR): Drift {
  const drift = findDrift(files, outDir);
  mkdirSync(outDir, { recursive: true });
  for (const file of files) {
    if (drift.stale.includes(file.name)) writeFileSync(path.join(outDir, file.name), file.sql);
  }
  for (const name of drift.extra) rmSync(path.join(outDir, name));
  return drift;
}
