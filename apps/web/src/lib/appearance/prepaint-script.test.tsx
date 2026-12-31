import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PREPAINT_SCRIPT } from './appearance';

// SEC-S-028: the pre-paint script carries the request's nonce, and its text arrives unescaped.

const request = vi.hoisted(() => {
  const state: { nonce: string | null } = { nonce: 'bm9uY2UtZm9yLXRlc3Rz' };
  return state;
});
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers(request.nonce ? { 'x-nonce': request.nonce } : {})),
}));

const { PrepaintScript } = await import('./prepaint-script');

describe('SET-F-010 the pre-paint script element', () => {
  it('SEC-S-028 carries the nonce and the script text as it is', async () => {
    const html = renderToStaticMarkup(await PrepaintScript({}));
    expect(html).toBe(`<script nonce="bm9uY2UtZm9yLXRlc3Rz">${PREPAINT_SCRIPT}</script>`);
  });

  it('HOME-F-002 says whose page it is, for the copy of their cards', async () => {
    const html = renderToStaticMarkup(await PrepaintScript({ student: 'user-1' }));
    expect(html).toContain(' data-student="user-1">');
  });

  it('renders without a nonce where the proxy set none', async () => {
    request.nonce = null;
    const html = renderToStaticMarkup(await PrepaintScript({}));
    expect(html).toBe(`<script>${PREPAINT_SCRIPT}</script>`);
  });
});
