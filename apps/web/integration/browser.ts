import { NextRequest } from 'next/server';
import { AsyncLocalStorage } from 'node:async_hooks';
import { GET as authCallback } from '../src/app/(auth)/auth/callback/route';
import { isRedirectError } from '../src/lib/redirect-error';
import { proxy } from '../src/proxy';

// A browser as the server sees it: the site's cookies, sent with every request and changed by the
// answers. Each test opens as many as it needs, side by side.

export const SITE = 'http://localhost:3100';

const asking = new AsyncLocalStorage<Browser>();

/** The browser whose request is being answered; setup.ts gives `next/headers` its cookies. */
export function askingBrowser(): Browser {
  const browser = asking.getStore();
  if (browser === undefined) throw new Error('Only a request of a Browser has cookies.');
  return browser;
}

/** supabase-js's name for the session cookie of the local stack, and what @supabase/ssr adds. */
const SESSION = /^sb-127-auth-token(?:\.\d+)?$/u;
const ENCODED = 'base64-';

interface StoredSession {
  expires_at: number;
  expires_in: number;
  refresh_token: string;
}

export class Browser {
  private readonly jar = new Map<string, string>();

  get cookies(): ReadonlyMap<string, string> {
    return this.jar;
  }

  /** Keeps a cookie that an answer sets, or drops one that it takes away. */
  keep(name: string, value: string, { maxAge }: { maxAge?: number | undefined } = {}): void {
    if (maxAge === 0 || value === '') this.jar.delete(name);
    else this.jar.set(name, value);
  }

  /** As if the student, or the browser, had deleted the site's cookies: the session with them. */
  forgetCookies(): void {
    for (const name of [...this.cookies.keys()]) this.keep(name, '');
  }

  /** Whether a session's cookie is there; it may have ended all the same. */
  holdsSession(): boolean {
    return [...this.cookies.keys()].some((name) => SESSION.test(name));
  }

  private session(): StoredSession {
    const parts = [...this.cookies].filter(([name]) => SESSION.test(name)).sort();
    const text = parts.map(([, value]) => value).join('');
    const json = Buffer.from(text.slice(ENCODED.length), 'base64url').toString();
    return JSON.parse(json) as StoredSession;
  }

  /** What a new access token is asked for with; Supabase gives a new one each time (AUTH-F-005). */
  refreshToken(): string {
    return this.session().refresh_token;
  }

  /** As if this browser had been closed for an hour: the access token's time is over. */
  anHourLater(): void {
    const session = JSON.stringify({ ...this.session(), expires_at: 1, expires_in: 0 });
    const [first = '', ...others] = [...this.cookies.keys()].filter((name) => SESSION.test(name));
    for (const name of [first, ...others]) this.keep(name, '');
    this.keep(first.replace(/\.\d+$/u, ''), ENCODED + Buffer.from(session).toString('base64url'));
  }

  /** Runs what a request of this browser starts on the server. */
  ask<T>(handler: () => Promise<T>): Promise<T> {
    return asking.run(this, handler);
  }

  /** Sends a form: what its server action answers, or the path that it sends the browser to. */
  async send<T>(action: () => Promise<T>): Promise<T | string> {
    try {
      return await this.ask(action);
    } catch (error) {
      if (!isRedirectError(error)) throw error;
      return (error as { digest: string }).digest.split(';')[2] ?? '';
    }
  }

  private request(path: string): NextRequest {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    return new NextRequest(new URL(path, SITE), { headers: { cookie } });
  }

  /** Opens a page: the path that the proxy sends the browser to, or the page's own, or 404. */
  async open(path: string): Promise<string> {
    const answer = await proxy(this.request(path));
    for (const { name, value, maxAge } of answer.cookies.getAll())
      this.keep(name, value, { maxAge });
    if (answer.status === 404) return '404';
    return pathOf(answer) ?? path;
  }

  /** Opens the link of an auth email: the page that it ends on. */
  async follow(link: string): Promise<string> {
    const answer = await this.ask(() => authCallback(this.request(link)));
    return this.open(pathOf(answer) ?? '');
  }
}

function pathOf(answer: Response): string | null {
  const to = answer.headers.get('location');
  if (to === null) return null;
  const { pathname, search } = new URL(to, SITE);
  return `${pathname}${search}`;
}
