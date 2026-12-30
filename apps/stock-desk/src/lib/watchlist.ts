import { DEFAULT_WATCHLIST, normalizeTicker } from "@/lib/validate";

export const WATCH_KEY = "us-stock-desk-watchlist";
export const WATCH_EVENT = "us-stock-desk-watchlist";

export function readWatchlist(): string[] {
  if (typeof window === "undefined") return [...DEFAULT_WATCHLIST];
  const saved = window.localStorage.getItem(WATCH_KEY);
  if (!saved) return [...DEFAULT_WATCHLIST];
  try {
    const parsed = JSON.parse(saved) as unknown;
    if (!Array.isArray(parsed)) return [...DEFAULT_WATCHLIST];
    const list = parsed
      .map((item) => normalizeTicker(String(item)))
      .filter((item): item is string => Boolean(item));
    return list.length ? [...new Set(list)].slice(0, 30) : [...DEFAULT_WATCHLIST];
  } catch {
    return [...DEFAULT_WATCHLIST];
  }
}

export function writeWatchlist(symbols: string[]): string[] {
  const list = [...new Set(symbols.map((item) => normalizeTicker(item)).filter((item): item is string => Boolean(item)))].slice(0, 30);
  window.localStorage.setItem(WATCH_KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(WATCH_EVENT));
  return list;
}

export function toggleWatch(symbol: string): string[] {
  const ticker = normalizeTicker(symbol);
  if (!ticker) return readWatchlist();
  const current = readWatchlist();
  const next = current.includes(ticker) ? current.filter((item) => item !== ticker) : [ticker, ...current];
  return writeWatchlist(next.length ? next : [...DEFAULT_WATCHLIST]);
}
