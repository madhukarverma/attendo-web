import { describe, expect, it, vi } from 'vitest';
import { llmsText } from './llms';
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
    expect(lines.filter((line) => line.startsWith('- ['))).toHaveLength(PUBLIC_PAGES.length);
  });
});
