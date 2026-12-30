const WINDOW_MS = 60_000;
const MAX_HITS = 12;
const hits = new Map<string, number[]>();

export function allowRequest(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 2000) {
    const first = hits.keys().next().value;
    if (first) hits.delete(first);
  }
  return true;
}
