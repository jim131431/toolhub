import { cacheGet, cacheGetStale, cacheSet } from "@/lib/cache";
import {
  BROWSER_UA,
  cookieHeaderFromResponse,
  fetchJson,
  fetchText,
} from "@/lib/http";
import type { ChartBar, ChartPayload, QuoteRow, SearchHit } from "@/lib/types";
import { nowIso } from "@/lib/format";

type YahooAuth = { cookie: string; crumb: string; expires: number };

let authCache: YahooAuth | null = null;

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

async function getYahooAuth(): Promise<YahooAuth> {
  if (authCache && Date.now() < authCache.expires) return authCache;

  const boot = await fetchText("https://fc.yahoo.com", {
    headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
    redirect: "manual",
    timeoutMs: 5000,
  });
  let cookie = cookieHeaderFromResponse(boot.headers);

  if (!cookie) {
    const alt = await fetchText("https://query1.finance.yahoo.com", {
      headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
      redirect: "manual",
      timeoutMs: 5000,
    });
    cookie = cookieHeaderFromResponse(alt.headers);
  }

  const crumbRes = await fetchText("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "*/*",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    timeoutMs: 6000,
  });

  const crumb = crumbRes.text.trim();
  if (crumbRes.status !== 200 || !crumb || crumb.includes("<")) {
    throw new Error("Yahoo Finance 登录校验失败，暂时拿不到报价凭证。");
  }

  authCache = { cookie, crumb, expires: Date.now() + 25 * 60 * 1000 };
  return authCache;
}

function mapQuote(raw: Record<string, unknown>): QuoteRow {
  return {
    symbol: String(raw.symbol || ""),
    name: str(raw.longName) || str(raw.shortName) || str(raw.displayName),
    exchange: str(raw.fullExchangeName) || str(raw.exchange),
    quoteType: str(raw.quoteType),
    currency: str(raw.currency),
    marketState: str(raw.marketState),
    price: num(raw.regularMarketPrice),
    change: num(raw.regularMarketChange),
    changePercent: num(raw.regularMarketChangePercent),
    previousClose: num(raw.regularMarketPreviousClose),
    open: num(raw.regularMarketOpen),
    dayHigh: num(raw.regularMarketDayHigh),
    dayLow: num(raw.regularMarketDayLow),
    volume: num(raw.regularMarketVolume),
    avgVolume3Month: num(raw.averageDailyVolume3Month),
    marketCap: num(raw.marketCap),
    trailingPE: num(raw.trailingPE),
    forwardPE: num(raw.forwardPE),
    fiftyTwoWeekHigh: num(raw.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: num(raw.fiftyTwoWeekLow),
    bid: num(raw.bid),
    ask: num(raw.ask),
    regularMarketTime: num(raw.regularMarketTime),
    preMarketPrice: num(raw.preMarketPrice),
    postMarketPrice: num(raw.postMarketPrice),
  };
}

async function quotesFromChart(symbols: string[]): Promise<QuoteRow[]> {
  const rows: QuoteRow[] = [];
  for (const symbol of symbols) {
    const chart = await fetchYahooChart(symbol, "1d", "1m");
    rows.push({
      symbol: chart.symbol,
      name: chart.name,
      exchange: chart.exchange,
      quoteType: null,
      currency: chart.currency,
      marketState: null,
      price: chart.regularMarketPrice,
      change:
        chart.regularMarketPrice !== null && chart.previousClose !== null
          ? chart.regularMarketPrice - chart.previousClose
          : null,
      changePercent:
        chart.regularMarketPrice !== null && chart.previousClose
          ? ((chart.regularMarketPrice - chart.previousClose) / chart.previousClose) * 100
          : null,
      previousClose: chart.previousClose,
      open: chart.bars[0]?.open ?? null,
      dayHigh: chart.dayHigh,
      dayLow: chart.dayLow,
      volume: chart.volume,
      avgVolume3Month: null,
      marketCap: null,
      trailingPE: null,
      forwardPE: null,
      fiftyTwoWeekHigh: chart.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: chart.fiftyTwoWeekLow,
      bid: null,
      ask: null,
      regularMarketTime: chart.regularMarketTime,
      preMarketPrice: null,
      postMarketPrice: null,
    });
  }
  return rows;
}

export async function fetchYahooQuotes(symbols: string[]): Promise<{
  quotes: QuoteRow[];
  source: string;
  fetchedAt: string;
  warning: string | null;
}> {
  const key = `quotes:${symbols.join(",")}`;
  const cached = cacheGet<{
    quotes: QuoteRow[];
    source: string;
    fetchedAt: string;
    warning: string | null;
  }>(key);
  if (cached) return cached;

  let warning: string | null = null;
  try {
    const auth = await getYahooAuth();
    const url = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(
      symbols.join(","),
    )}&crumb=${encodeURIComponent(auth.crumb)}`;
    const result = await fetchJson<{
      quoteResponse?: { result?: Record<string, unknown>[]; error?: { description?: string } };
    }>(url, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "application/json",
        ...(auth.cookie ? { Cookie: auth.cookie } : {}),
      },
    });
    const list = result.json?.quoteResponse?.result;
    if (result.status !== 200 || !list) {
      throw new Error(
        result.json?.quoteResponse?.error?.description ||
          `Yahoo 报价接口返回 HTTP ${result.status}`,
      );
    }
    const quotes = symbols
      .map((symbol) => list.find((item) => String(item.symbol).toUpperCase() === symbol))
      .filter((item): item is Record<string, unknown> => Boolean(item))
      .map(mapQuote);
    if (!quotes.length) {
      throw new Error("Yahoo 报价接口没有返回这些代码的数据。");
    }
    const payload = {
      quotes,
      source: "Yahoo Finance quote API",
      fetchedAt: nowIso(),
      warning: null,
    };
    cacheSet(key, payload, 12_000);
    return payload;
  } catch {
    warning = "报价这次不完整，已改用图表价格。市盈率和市值可能暂时没有。";
    authCache = null;
  }

  try {
    const quotes = await quotesFromChart(symbols);
    if (!quotes.length) throw new Error("chart empty");
    const payload = {
      quotes,
      source: "Yahoo Finance chart API",
      fetchedAt: nowIso(),
      warning,
    };
    cacheSet(key, payload, 12_000);
    return payload;
  } catch {
    const stale = cacheGetStale<{
      quotes: QuoteRow[];
      source: string;
      fetchedAt: string;
      warning: string | null;
    }>(key);
    if (stale) {
      return { ...stale, warning: "行情源暂时没有新数据，下面是刚才成功取到的报价。" };
    }
    throw new Error("报价暂时不可用，请稍后再试。");
  }
}

type YahooChartResponse = {
  chart?: {
    result?: Array<{
      meta?: Record<string, unknown>;
      timestamp?: number[];
      indicators?: { quote?: Array<Record<string, Array<number | null>>> };
    }>;
    error?: { description?: string };
  };
};

export async function fetchYahooChart(
  symbol: string,
  range: string,
  interval: string,
): Promise<ChartPayload> {
  const key = `chart:${symbol}:${range}:${interval}`;
  const cached = cacheGet<ChartPayload>(key);
  if (cached) return cached;

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol,
  )}?interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(
    range,
  )}&includePrePost=false&events=div%7Csplit`;
  let result: { status: number; json: YahooChartResponse | null; text: string };
  try {
    result = await fetchJson<YahooChartResponse>(url, {
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
      timeoutMs: 6000,
    });
  } catch {
    const stale = cacheGetStale<ChartPayload>(key);
    if (stale) return stale;
    throw new Error("图表暂时不可用，请稍后再试。");
  }
  const node = result.json?.chart?.result?.[0];
  if (result.status !== 200 || !node?.meta) {
    const stale = cacheGetStale<ChartPayload>(key);
    if (stale) return stale;
    throw new Error("图表暂时不可用，请稍后再试。");
  }

  const timestamps = node.timestamp || [];
  const quote = node.indicators?.quote?.[0] || {};
  const bars: ChartBar[] = [];
  for (let i = 0; i < timestamps.length; i += 1) {
    const open = quote.open?.[i];
    const high = quote.high?.[i];
    const low = quote.low?.[i];
    const close = quote.close?.[i];
    const volume = quote.volume?.[i];
    if (
      typeof open !== "number" ||
      typeof high !== "number" ||
      typeof low !== "number" ||
      typeof close !== "number"
    ) {
      continue;
    }
    bars.push({
      time: timestamps[i],
      open,
      high,
      low,
      close,
      volume: typeof volume === "number" ? volume : 0,
    });
  }

  const meta = node.meta;
  const payload: ChartPayload = {
    symbol: String(meta.symbol || symbol),
    name: str(meta.longName) || str(meta.shortName),
    currency: str(meta.currency),
    exchange: str(meta.fullExchangeName) || str(meta.exchangeName),
    interval,
    range,
    timezone: str(meta.exchangeTimezoneName) || str(meta.timezone),
    regularMarketPrice: num(meta.regularMarketPrice),
    regularMarketTime: num(meta.regularMarketTime),
    previousClose: num(meta.previousClose) ?? num(meta.chartPreviousClose),
    dayHigh: num(meta.regularMarketDayHigh),
    dayLow: num(meta.regularMarketDayLow),
    volume: num(meta.regularMarketVolume),
    fiftyTwoWeekHigh: num(meta.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: num(meta.fiftyTwoWeekLow),
    bars,
  };
  cacheSet(key, payload, interval === "1m" ? 12_000 : 30_000);
  return payload;
}

export async function searchYahoo(query: string): Promise<SearchHit[]> {
  const key = `search:${query.toLowerCase()}`;
  const cached = cacheGet<SearchHit[]>(key);
  if (cached) return cached;

  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(
    query,
  )}&quotesCount=8&newsCount=0&listsCount=0`;
  const result = await fetchJson<{
    quotes?: Array<Record<string, unknown>>;
  }>(url, {
    headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
  });
  if (result.status !== 200 || !result.json?.quotes) {
    const stale = cacheGetStale<SearchHit[]>(key);
    if (stale) return stale;
    throw new Error("搜索暂时不可用，请稍后再试。");
  }
  const hits = result.json.quotes
    .filter((item) => {
      const type = String(item.quoteType || "");
      return type === "EQUITY" || type === "ETF";
    })
    .map((item) => ({
      symbol: String(item.symbol || "").toUpperCase(),
      name: String(item.longname || item.shortname || item.symbol || ""),
      exchange: str(item.exchDisp) || str(item.exchange),
      quoteType: str(item.quoteType),
    }))
    .filter((item) => item.symbol);
  cacheSet(key, hits, 60_000);
  return hits;
}
