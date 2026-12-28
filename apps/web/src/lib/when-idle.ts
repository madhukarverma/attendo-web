/**
 * Runs `task` once the browser has nothing better to do, after 4 seconds at the latest: for what
 * the page doesn't wait for. Returns what calls it off.
 */
export function whenIdle(task: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(task, { timeout: 4000 });
    return () => {
      window.cancelIdleCallback(id);
    };
  }
  const id = window.setTimeout(task, 2000);
  return () => {
    window.clearTimeout(id);
  };
}
