const MIN_MS = 2400; // long enough to see the threads become a motif
const shown = new Set<string>(); // kept until the page is reloaded or closed

/**
 * Starts the work at once. The first time for each kind it also waits until the loader
 * has been seen. Never waits after a failure, or for people who asked for less motion.
 */
export async function showFor<T extends object>(kind: string, work: () => Promise<T>): Promise<T> {
  const wait = !shown.has(kind) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  shown.add(kind);
  const seen = new Promise((resolve) => setTimeout(resolve, wait ? MIN_MS : 0));
  const result = await work(); // throws at once if it fails
  if (wait && !("error" in result)) await seen; // our API calls return { error } when they fail
  return result;
}
