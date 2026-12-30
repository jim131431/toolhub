import type { HistoryPayload, PricePoint, RangeKey } from "./types";
import { normalizeTicker } from "./tickers";

const HOSTS = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"] as const;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const TTL_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 9000;

type CacheEntry = { expires: number; payload: HistoryPayload };
const cache = new Map<string, CacheEntry>();

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        currency?: string;
        shortName?: string;
        longName?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{ close?: Array<number | null> }>;
        adjclose?: Array<{ adjclose?: Array<number | null> }>;
      };
    }>;
    error?: { code?: string; description?: string } | null;
  };
};

function intervalFor(range: RangeKey): "1wk" | "1mo" {
  return range === "10y" ? "1mo" : "1wk";
}

async function fetchJson(url: string): Promise<YahooChart> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
      },
      signal: ctrl.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      const err = new Error(`Yahoo Finance returned HTTP ${res.status}`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    return (await res.json()) as YahooChart;
  } finally {
    clearTimeout(timer);
  }
}

function parseChart(data: YahooChart, symbol: string, range: RangeKey, interval: "1wk" | "1mo"): HistoryPayload {
  const result = data.chart?.result?.[0];
  if (!result?.timestamp?.length) {
    throw new Error("NO_DATA");
  }
  const adj = result.indicators?.adjclose?.[0]?.adjclose;
  const close = result.indicators?.quote?.[0]?.close;
  const prices: PricePoint[] = [];
  for (let i = 0; i < result.timestamp.length; i++) {
    const raw = adj?.[i] ?? close?.[i];
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) continue;
    prices.push({ t: result.timestamp[i] * 1000, c: raw });
  }
  if (prices.length < 4) throw new Error("NO_DATA");
  return {
    symbol: result.meta?.symbol || symbol,
    name: result.meta?.longName || result.meta?.shortName || symbol,
    currency: result.meta?.currency || "USD",
    interval,
    range,
    prices,
    source: "Yahoo Finance",
    fetchedAt: new Date().toISOString(),
    cached: false,
  };
}

export async function getHistory(rawSymbol: string, range: RangeKey): Promise<HistoryPayload> {
  const symbol = normalizeTicker(rawSymbol);
  if (!symbol) {
    const err = new Error("INVALID_TICKER");
    throw err;
  }
  const interval = intervalFor(range);
  const key = `${symbol}|${range}|${interval}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    return { ...hit.payload, cached: true };
  }

  let lastError: unknown;
  for (const host of HOSTS) {
    const url =
      `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}` +
      `?interval=${interval}&range=${range}&includeAdjustedClose=true&events=div%7Csplit`;
    try {
      const data = await fetchJson(url);
      if (data.chart?.error || !data.chart?.result) {
        throw new Error("NO_DATA");
      }
      const payload = parseChart(data, symbol, range, interval);
      cache.set(key, { expires: Date.now() + TTL_MS, payload });
      return payload;
    } catch (err) {
      lastError = err;
    }
  }

  if (interval === "1wk") {
    for (const host of HOSTS) {
      const url =
        `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}` +
        `?interval=1mo&range=${range}&includeAdjustedClose=true`;
      try {
        const data = await fetchJson(url);
        const payload = parseChart(data, symbol, range, "1mo");
        cache.set(key, { expires: Date.now() + TTL_MS, payload });
        return payload;
      } catch (err) {
        lastError = err;
      }
    }
  }

  const message = lastError instanceof Error ? lastError.message : "FETCH_FAILED";
  if (message === "NO_DATA" || message.includes("404")) {
    throw new Error("NO_DATA");
  }
  throw new Error("FETCH_FAILED");
}
