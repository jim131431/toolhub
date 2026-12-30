export const POPULAR_TICKERS = [
  "NVDA",
  "AAPL",
  "MSFT",
  "TSLA",
  "AMZN",
  "META",
  "GOOGL",
  "QQQ",
  "VOO",
  "SPY",
  "SCHD",
  "BTC-USD",
] as const;

const TICKER_RE = /^[A-Z0-9][A-Z0-9.\-]{0,11}$/;

export function normalizeTicker(raw: string): string | null {
  const symbol = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!TICKER_RE.test(symbol)) return null;
  if (symbol.includes("..") || symbol.includes("--") || symbol.startsWith(".") || symbol.endsWith(".")) {
    return null;
  }
  return symbol;
}

export const RANGES = ["1y", "3y", "5y", "10y"] as const;
