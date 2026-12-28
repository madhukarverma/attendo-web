// Stands in for the browser's `caches`, which neither Node.js nor jsdom has: the copies of answers
// under their addresses. As in a browser, a cache that was opened before it was deleted still takes
// what is put in it, and nobody finds that there. `log` has each deletion, in order.
//   const store = fakeCaches(); vi.stubGlobal('caches', store.caches);
export function fakeCaches() {
  const stores = new Map<string, Map<string, Response>>();
  const log: string[] = [];

  function open(name: string) {
    const store = stores.get(name) ?? new Map<string, Response>();
    stores.set(name, store);
    return Promise.resolve({
      match: (address: string) => Promise.resolve(store.get(address)?.clone()),
      put: (address: string, response: Response) => {
        store.set(address, response);
        return Promise.resolve();
      },
      delete: (address: string) => Promise.resolve(store.delete(address)),
      keys: () =>
        Promise.resolve([...store.keys()].map((address) => ({ url: `https://a.test${address}` }))),
    });
  }

  return {
    log,
    caches: {
      open,
      keys: () => Promise.resolve([...stores.keys()]),
      has: (name: string) => Promise.resolve(stores.has(name)),
      delete: (name: string) => {
        log.push(name);
        return Promise.resolve(stores.delete(name));
      },
    },
    /** What is kept: the addresses in each cache. */
    kept: () => Object.fromEntries([...stores].map(([name, store]) => [name, [...store.keys()]])),
    /** Puts copies there, as an earlier page or worker did. */
    fill: async (name: string, addresses: readonly string[] = []) => {
      const cache = await open(name);
      await Promise.all(addresses.map((address) => cache.put(address, new Response('a page'))));
    },
  };
}
