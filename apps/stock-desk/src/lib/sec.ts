import { cacheGet, cacheSet } from "@/lib/cache";
import { fetchJson, fetchText, SEC_UA } from "@/lib/http";
import type { SecFiling } from "@/lib/types";

type TickerMap = Record<string, { cik: string; title: string }>;

const INTERESTING_FORMS = new Set([
  "S-1",
  "S-1/A",
  "F-1",
  "F-1/A",
  "424B4",
  "424B3",
  "S-3",
  "S-3/A",
  "8-K",
  "8-K/A",
  "10-Q",
  "10-Q/A",
  "10-K",
  "10-K/A",
  "6-K",
  "20-F",
]);

function padCik(cik: string | number): string {
  return String(cik).replace(/\D/g, "").padStart(10, "0");
}

function filingUrl(cik: string, accession: string, primary: string | null): string {
  const cikNum = String(Number(cik));
  const acc = accession.replace(/-/g, "");
  if (primary) {
    return `https://www.sec.gov/Archives/edgar/data/${cikNum}/${acc}/${primary}`;
  }
  return `https://www.sec.gov/Archives/edgar/data/${cikNum}/${acc}/${accession}-index.htm`;
}

export async function loadTickerMap(): Promise<TickerMap> {
  const cached = cacheGet<TickerMap>("sec:tickers");
  if (cached) return cached;
  const result = await fetchJson<Record<string, { cik_str: number; ticker: string; title: string }>>(
    "https://www.sec.gov/files/company_tickers.json",
    {
      headers: {
        "User-Agent": SEC_UA,
        Accept: "application/json",
      },
      timeoutMs: 15000,
    },
  );
  if (result.status !== 200 || !result.json) {
    throw new Error(`SEC 公司代码表暂时不可用（HTTP ${result.status}）。`);
  }
  const map: TickerMap = {};
  for (const row of Object.values(result.json)) {
    if (!row?.ticker) continue;
    map[row.ticker.toUpperCase()] = {
      cik: padCik(row.cik_str),
      title: row.title,
    };
  }
  cacheSet("sec:tickers", map, 12 * 60 * 60 * 1000);
  return map;
}

export async function fetchSecFilings(ticker: string): Promise<{
  ticker: string;
  cik: string;
  companyName: string;
  exchanges: string[];
  filings: SecFiling[];
}> {
  const key = `sec:filings:${ticker}`;
  const cached = cacheGet<{
    ticker: string;
    cik: string;
    companyName: string;
    exchanges: string[];
    filings: SecFiling[];
  }>(key);
  if (cached) return cached;

  const map = await loadTickerMap();
  const hit = map[ticker];
  if (!hit) {
    throw new Error(`SEC 代码表里没有找到 ${ticker}。`);
  }

  const result = await fetchJson<{
    name?: string;
    cik?: string;
    tickers?: string[];
    exchanges?: string[];
    filings?: {
      recent?: {
        accessionNumber?: string[];
        filingDate?: string[];
        reportDate?: string[];
        form?: string[];
        primaryDocument?: string[];
        primaryDocDescription?: string[];
        items?: string[];
      };
    };
  }>(`https://data.sec.gov/submissions/CIK${hit.cik}.json`, {
    headers: {
      "User-Agent": SEC_UA,
      Accept: "application/json",
    },
    timeoutMs: 15000,
  });

  if (result.status !== 200 || !result.json?.filings?.recent) {
    throw new Error(`SEC 公告接口暂时不可用（HTTP ${result.status}）。`);
  }

  const recent = result.json.filings.recent;
  const forms = recent.form || [];
  const filings: SecFiling[] = [];
  for (let i = 0; i < forms.length; i += 1) {
    const form = forms[i];
    if (!INTERESTING_FORMS.has(form)) continue;
    const accession = recent.accessionNumber?.[i];
    const filingDate = recent.filingDate?.[i];
    if (!accession || !filingDate) continue;
    const primary = recent.primaryDocument?.[i] || null;
    filings.push({
      form,
      filingDate,
      reportDate: recent.reportDate?.[i] || null,
      accessionNumber: accession,
      primaryDocument: primary,
      description: recent.primaryDocDescription?.[i] || null,
      url: filingUrl(hit.cik, accession, primary),
      items: recent.items?.[i] || null,
    });
    if (filings.length >= 40) break;
  }

  const payload = {
    ticker,
    cik: hit.cik,
    companyName: result.json.name || hit.title,
    exchanges: result.json.exchanges || [],
    filings,
  };
  cacheSet(key, payload, 5 * 60 * 1000);
  return payload;
}

export type SecCurrentFiling = {
  form: string;
  companyName: string;
  cik: string;
  filedAt: string;
  accessionNumber: string;
  url: string;
  title: string;
};

export async function fetchSecCurrentFilings(formType: string): Promise<SecCurrentFiling[]> {
  const key = `sec:current:${formType}`;
  const cached = cacheGet<SecCurrentFiling[]>(key);
  if (cached) return cached;

  const url = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=${encodeURIComponent(
    formType,
  )}&owner=include&count=40&output=atom`;
  const result = await fetchText(url, {
    headers: {
      "User-Agent": SEC_UA,
      Accept: "application/atom+xml,application/xml,text/xml",
    },
    timeoutMs: 15000,
  });
  if (result.status !== 200) {
    throw new Error(`SEC 最新 ${formType} 列表暂时不可用（HTTP ${result.status}）。`);
  }

  const entries = [...result.text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  const filings: SecCurrentFiling[] = entries.map((match) => {
    const block = match[1];
    const title = block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || "";
    const href = block.match(/<link[^>]*href="([^"]+)"/)?.[1] || "";
    const updated = block.match(/<updated>([\s\S]*?)<\/updated>/)?.[1]?.trim() || "";
    const form = block.match(/term="([^"]+)"/)?.[1] || formType;
    const accession =
      block.match(/accession-number=([0-9-]+)/)?.[1] ||
      block.match(/AccNo:<\/b>\s*([0-9-]+)/)?.[1] ||
      "";
    const filed = block.match(/Filed:<\/b>\s*([0-9-]+)/)?.[1] || updated.slice(0, 10);
    const cik = title.match(/\((\d{6,10})\)/)?.[1] || "";
    const companyName = title
      .replace(/^[A-Z0-9/-]+\s*-\s*/i, "")
      .replace(/\s*\(\d+\)\s*(\([^)]*\)\s*)?$/i, "")
      .replace(/\s+/g, " ")
      .trim();
    return {
      form,
      companyName,
      cik: cik ? padCik(cik) : "",
      filedAt: filed,
      accessionNumber: accession,
      url: href,
      title,
    };
  });
  cacheSet(key, filings, 5 * 60 * 1000);
  return filings;
}
