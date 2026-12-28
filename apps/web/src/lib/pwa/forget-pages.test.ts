import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeCaches } from '../../test/caches';
import { forgetPages } from './forget-pages';
import { markOf, pagesCache } from './kept-pages';

// 4.4.9: the copies of the app's pages go when the student signs out, and nothing else does.

const reportLazily = vi.hoisted(() => vi.fn());
vi.mock('../sentry/report-lazily', () => ({ reportLazily }));

const MARK = markOf('student-1');
const OTHERS = ['attendo-public-pages-r1', 'serwist-precache-v2-https://a.test/'];
let store: ReturnType<typeof fakeCaches>;

beforeEach(async () => {
  store = fakeCaches();
  for (const name of [pagesCache('r1'), pagesCache('r2'), MARK, ...OTHERS]) await store.fill(name);
  vi.stubGlobal('caches', store.caches);
  vi.stubGlobal('window', { caches: store.caches });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('4.4.9 forgetting the kept pages', () => {
  it('4.4.9 the mark goes first, so that the worker keeps nothing more, then every copy', async () => {
    await forgetPages();
    expect(store.log[0]).toBe(MARK);
    expect(Object.keys(store.kept())).toEqual(OTHERS);
    expect(reportLazily).not.toHaveBeenCalled();
  });

  it('4.4.9 one that cannot be deleted is reported, and keeps none of the others', async () => {
    const refused = new DOMException('The disk is full.', 'UnknownError');
    vi.spyOn(store.caches, 'delete').mockRejectedValueOnce(refused);
    await forgetPages();
    expect(Object.keys(store.kept())).toEqual(OTHERS);
    expect(reportLazily).toHaveBeenCalledExactlyOnceWith(refused);
  });

  it('4.4.9 a browser that lets nobody at its caches keeps nobody signed in', async () => {
    const refused = new DOMException('The operation is insecure.', 'SecurityError');
    vi.spyOn(store.caches, 'keys').mockRejectedValue(refused);
    await expect(forgetPages()).resolves.toBeUndefined();
    expect(reportLazily).toHaveBeenCalledExactlyOnceWith(refused);
  });

  it('4.4.9 a browser without copies has nothing to forget', async () => {
    vi.stubGlobal('window', {});
    await forgetPages();
    expect(store.log).toEqual([]);
    expect(reportLazily).not.toHaveBeenCalled();
  });
});
