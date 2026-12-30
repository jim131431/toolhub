type CacheEntry<T> = {
  expires: number;
  value: T;
};

const store = new Map<string, CacheEntry<unknown>>();
const lastGood = new Map<string, unknown>();

export function cacheGet<T>(key: string): T | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    store.delete(key);
    return null;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expires: Date.now() + ttlMs });
  lastGood.set(key, value);
}

export function cacheGetStale<T>(key: string): T | null {
  if (!lastGood.has(key)) return null;
  return lastGood.get(key) as T;
}

export async function withCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<{ value: T; cached: boolean }> {
  const hit = cacheGet<T>(key);
  if (hit !== null) return { value: hit, cached: true };
  const value = await loader();
  cacheSet(key, value, ttlMs);
  return { value, cached: false };
}
