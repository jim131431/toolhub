const TICKER_RE = /^[A-Z][A-Z0-9.\-]{0,9}$/;

export function normalizeTicker(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const symbol = raw.trim().toUpperCase();
  if (!TICKER_RE.test(symbol)) return null;
  return symbol;
}

export function parseTickerList(raw: string | null | undefined, max = 30): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const symbol = normalizeTicker(part);
    if (symbol && !out.includes(symbol)) out.push(symbol);
    if (out.length >= max) break;
  }
  return out;
}

export const DEFAULT_WATCHLIST = [
  "SPY",
  "QQQ",
  "IWM",
  "DIA",
  "SMH",
  "XLK",
  "NVDA",
  "AAPL",
  "MSFT",
  "TSLA",
  "META",
  "AMZN",
  "MP",
] as const;

export const TIMEFRAMES: Record<
  string,
  { range: string; interval: string; label: string }
> = {
  "1D": { range: "1d", interval: "1m", label: "1D 分时" },
  "5D": { range: "5d", interval: "15m", label: "5D" },
  "1M": { range: "1mo", interval: "1d", label: "1M" },
  "3M": { range: "3mo", interval: "1d", label: "3M" },
  "6M": { range: "6mo", interval: "1d", label: "6M" },
  "1Y": { range: "1y", interval: "1d", label: "1Y" },
};

export function isDailyInterval(interval: string): boolean {
  return interval === "1d" || interval === "1wk" || interval === "1mo";
}
