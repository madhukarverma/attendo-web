import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  checkNoEmDash,
  checkSupportedLine,
  fail,
  parseInline,
  type LegalInline,
} from './legal-document';

// PUB-F-002, spec 15.7 step 9: /changelog shows apps/web/CHANGELOG.md, which each release's
// version PR writes with `changeset version` (ADR-0031), newest release first as the file keeps
// them, read when the page is built. Under each version the changes stay grouped by kind. The
// commit each change came with and the "Updated dependencies" entries are for developers, so they
// are left out. An entry is plain text that may use the legal pages' inline Markdown (bold, code,
// links) under their line rules (no em dash, no other Markdown); anything else in the file stops
// the build instead of showing wrongly.

type ChangeKind = 'major' | 'minor' | 'patch';

export interface Release {
  version: string;
  /** Empty when every entry was for developers only. */
  groups: { kind: ChangeKind; changes: LegalInline[][] }[];
}

const FILE = 'apps/web/CHANGELOG.md';
const KINDS: Record<string, ChangeKind> = {
  'Major Changes': 'major',
  'Minor Changes': 'minor',
  'Patch Changes': 'patch',
};

/** The releases in a Changesets CHANGELOG.md, newest first; throws, naming the line, on others. */
export function parseChangelog(source: string): Release[] {
  const releases: Release[] = [];
  // The entry being read; null while skipping an "Updated dependencies" entry and its list.
  let entry: { lines: string[]; start: number } | null | undefined;

  const close = () => {
    const group = releases.at(-1)?.groups.at(-1);
    if (entry && group) group.changes.push(parseInline(entry.lines.join(' '), entry.start, FILE));
    entry = undefined;
  };

  source.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    checkNoEmDash(raw, line, FILE);
    // Blank lines only separate: an entry runs on to the next item or heading, so a change written
    // in two paragraphs (changesets indents both) stays one entry.
    if (raw.trim() === '') return;
    // The package's name, the file's first line.
    if (index === 0 && raw.startsWith('# ')) return;
    const version = /^## (\d+\.\d+\.\d+)$/.exec(raw)?.[1];
    if (version !== undefined) {
      close();
      releases.push({ version, groups: [] });
      return;
    }
    const heading = /^### (.+)$/.exec(raw)?.[1];
    if (heading !== undefined) {
      close();
      const release = releases.at(-1);
      const kind = KINDS[heading];
      if (release === undefined || kind === undefined) fail(line, `unknown heading "${raw}"`, FILE);
      release.groups.push({ kind, changes: [] });
      return;
    }
    const text = /^- (?:[0-9a-f]{7,40}: )?(.+)$/.exec(raw)?.[1];
    if (text !== undefined) {
      close();
      if (releases.at(-1)?.groups.at(-1) === undefined) {
        fail(line, 'a change comes before its version and kind', FILE);
      }
      if (text.startsWith('Updated dependencies')) {
        entry = null;
        return;
      }
      checkSupportedLine(text, line, FILE);
      entry = { lines: [text], start: line };
      return;
    }
    // An entry's next line or paragraph, or a package under "Updated dependencies".
    if (raw.startsWith('  ') && entry !== undefined) {
      if (entry === null) return;
      if (/^\s+[-*+]\s/.test(raw)) fail(line, "a change's text doesn't hold a list", FILE);
      checkSupportedLine(raw.trim(), line, FILE);
      entry.lines.push(raw.trim());
      return;
    }
    fail(line, `unsupported line "${raw.trim()}"`, FILE);
  });
  close();
  for (const release of releases) {
    release.groups = release.groups.filter((group) => group.changes.length > 0);
  }
  return releases;
}

/** apps/web/CHANGELOG.md's releases, or none before the first version PR has written it. */
export async function readChangelog(): Promise<Release[]> {
  // `next build` and Vitest both run in apps/web.
  const file = path.join(process.cwd(), 'CHANGELOG.md');
  let source: string;
  try {
    source = await readFile(file, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return [];
    throw error;
  }
  return parseChangelog(source);
}
