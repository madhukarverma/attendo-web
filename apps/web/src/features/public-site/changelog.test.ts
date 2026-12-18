import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import packageJson from '../../../package.json';
import { parseChangelog, readChangelog } from './changelog';

// PUB-F-002, spec 15.7 step 9: /changelog shows apps/web/CHANGELOG.md, as `changeset version`
// writes it. The parser keeps what students read (versions, kinds, entries with inline Markdown),
// drops what is for developers (commit hashes, "Updated dependencies") and refuses the rest.

/** A CHANGELOG.md as `changeset version` writes it, with two releases. */
const SAMPLE = [
  '# @attendo/web',
  '',
  '## 0.2.0',
  '',
  '### Minor Changes',
  '',
  '- 1a2b3c4: A **new** page that runs',
  '  over two lines, see [Help](/help).',
  '- Another change, written without its commit.',
  '',
  '### Patch Changes',
  '',
  '- 5d6e7f8: The `Saved` chip waits less.',
  '- 9a8b7c6: A change in two paragraphs.',
  '  ',
  '  The second one.',
  '- Updated dependencies [1a2b3c4]',
  '- Updated dependencies [5d6e7f8]',
  '  - @attendo/ui@0.0.2',
  '',
  '## 0.1.0',
  '',
  '### Patch Changes',
  '',
  '- Updated dependencies [0a1b2c3]',
  '  - @attendo/ui@0.0.1',
  '',
].join('\n');

describe('PUB-F-002 the changelog as releases', () => {
  it('PUB-F-002 reads each version, its kinds and their entries, newest first', () => {
    expect(parseChangelog(SAMPLE)).toEqual([
      {
        version: '0.2.0',
        groups: [
          {
            kind: 'minor',
            changes: [
              [
                { kind: 'text', text: 'A ' },
                { kind: 'strong', text: 'new' },
                { kind: 'text', text: ' page that runs over two lines, see ' },
                { kind: 'link', text: 'Help', href: '/help' },
                { kind: 'text', text: '.' },
              ],
              [{ kind: 'text', text: 'Another change, written without its commit.' }],
            ],
          },
          {
            kind: 'patch',
            changes: [
              [
                { kind: 'text', text: 'The ' },
                { kind: 'code', text: 'Saved' },
                { kind: 'text', text: ' chip waits less.' },
              ],
              [{ kind: 'text', text: 'A change in two paragraphs. The second one.' }],
            ],
          },
        ],
      },
      // Only dependency updates: the version stays, with nothing for students in it.
      { version: '0.1.0', groups: [] },
    ]);
  });

  it('PUB-F-002 reads Windows line ends and a major release', () => {
    const source = ['# @attendo/web', '', '## 1.0.0', '', '### Major Changes', '', '- Big.'];
    expect(parseChangelog(source.join('\r\n'))).toEqual([
      {
        version: '1.0.0',
        groups: [{ kind: 'major', changes: [[{ kind: 'text', text: 'Big.' }]] }],
      },
    ]);
    expect(parseChangelog('')).toEqual([]);
  });

  it('PUB-F-002 refuses what the page could show wrongly, naming the line', () => {
    const parse =
      (...lines: string[]) =>
      () =>
        parseChangelog(['# @attendo/web', '', ...lines].join('\n'));
    expect(parse('## 0.1.0', '', '- Early.')).toThrow(
      /apps\/web\/CHANGELOG.md, line 5: a change comes before its version and kind/u,
    );
    expect(parse('### Minor Changes')).toThrow(/line 3: unknown heading "### Minor Changes"/u);
    expect(parse('## 0.1.0', '', '### Other Changes')).toThrow(/line 5: unknown heading/u);
    expect(parse('## v1')).toThrow(/line 3: unsupported line "## v1"/u);
    expect(parse('# Again')).toThrow(/unsupported line "# Again"/u);
    expect(parse('## 0.1.0', '', '### Patch Changes', '', 'A loose paragraph.')).toThrow(
      /line 7: unsupported line/u,
    );
    expect(parse('## 0.1.0', '', '### Patch Changes', '', '- A change', '  - nested')).toThrow(
      /line 8: a change's text doesn't hold a list/u,
    );
    // The legal pages' inline rules, with this file's name and line.
    expect(parse('## 0.1.0', '', '### Patch Changes', '', '- Some _emphasis_.')).toThrow(
      /apps\/web\/CHANGELOG.md, line 7: unsupported or broken formatting/u,
    );
    expect(parse('## 0.1.0', '', '### Patch Changes', '', '- [A](javascript:alert(1))')).toThrow(
      /line 7: links may go/u,
    );
    // Their line rules too, on every line of an entry: no em dash, no Markdown beyond the subset.
    const entry = (...lines: string[]) => parse('## 0.1.0', '', '### Patch Changes', '', ...lines);
    expect(entry('- An em dash \u2014 here.')).toThrow(/line 7: no em dashes/u);
    expect(entry('- 1a2b3c4: # A heading')).toThrow(/line 7: unsupported Markdown/u);
    for (const markdown of ['1. numbered', '| a | b |', '---', '> quoted']) {
      expect(entry('- A change', `  ${markdown}`)).toThrow(/line 8: unsupported Markdown/u);
    }
  });
});

describe('PUB-F-002 the changelog file', () => {
  let dir: string | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    if (dir !== undefined) await rm(dir, { recursive: true, force: true });
    dir = undefined;
  });

  /** Runs readChangelog as if `next build` ran in a new, empty folder. */
  async function inFolder(): Promise<string> {
    dir = await mkdtemp(path.join(tmpdir(), 'changelog-'));
    vi.spyOn(process, 'cwd').mockReturnValue(dir);
    return dir;
  }

  it('PUB-F-002 reads CHANGELOG.md beside the app', async () => {
    const folder = await inFolder();
    await writeFile(path.join(folder, 'CHANGELOG.md'), SAMPLE);
    expect((await readChangelog()).map((release) => release.version)).toEqual(['0.2.0', '0.1.0']);
  });

  it('PUB-F-002 has no releases before the first version PR writes the file', async () => {
    await inFolder();
    expect(await readChangelog()).toEqual([]);
  });

  it('PUB-F-002 any other read failure stops the build', async () => {
    const folder = await inFolder();
    await mkdir(path.join(folder, 'CHANGELOG.md'));
    await expect(readChangelog()).rejects.toThrow(/EISDIR/u);
  });

  it("PUB-F-002 the newest release on the page is the app's version", async () => {
    // The real file: none while the version is 0.0.0, then each version PR adds its release.
    const releases = await readChangelog();
    expect(releases[0]?.version ?? '0.0.0').toBe(packageJson.version);
  });
});
