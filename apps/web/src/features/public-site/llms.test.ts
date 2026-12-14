import { describe, expect, it, vi } from 'vitest';
import { helpContent, helpQuestions } from './help-content';
import { llmsFullText, llmsText } from './llms';
import { PUBLIC_PAGES } from './pages';

// The site address reads the public environment, which needs Supabase's two public values.
vi.hoisted(() => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'ci-placeholder-anon-key-not-a-secret');
});

vi.mock('next-intl/server', () => import('../../test/intl'));

describe('PUB-N-007 llms.txt', () => {
  it('PUB-N-007 says what Attendo is and lists every public page with its address and line', async () => {
    const text = await llmsText();
    const lines = text.split('\n');
    expect(lines[0]).toBe('# Attendo');
    expect(lines[2]).toMatch(/^> Attendo tracks your attendance/u);
    for (const page of PUBLIC_PAGES) {
      expect(text).toContain(`](${new URL(page.path, 'http://localhost:3000').toString()}): `);
    }
    // The pages, then the full file under "Optional".
    expect(lines.filter((line) => line.startsWith('- ['))).toHaveLength(PUBLIC_PAGES.length + 1);
    expect(text).toContain(
      '## Optional\n\n- [llms-full.txt](http://localhost:3000/llms-full.txt): ',
    );
  });

  it('PUB-N-007 llms-full.txt adds every help question and answer, and every error code', async () => {
    const [short, full, content] = await Promise.all([llmsText(), llmsFullText(), helpContent()]);
    expect(full.startsWith(short.slice(0, short.indexOf('## Optional')))).toBe(true);
    expect(full).not.toContain('## Optional');
    expect(full).toContain('\n## Help\n\n### Getting started\n\n#### Who is Attendo for?\n\n');
    for (const { question, answer } of helpQuestions(content)) {
      expect(full).toContain(`#### ${question}\n\n${answer}\n`);
    }
    expect(full).toContain('## Error codes\n');
    expect(full).toContain('- AUTH-101: Email or password is wrong.\n');
    expect(full.endsWith('\n')).toBe(true);
  });
});
