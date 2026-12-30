import { cacheGet, cacheSet } from "@/lib/cache";
import { nowIso } from "@/lib/format";
import { BROWSER_UA, fetchJson, fetchText, SEC_UA } from "@/lib/http";
import { fetchSecCurrentFilings, loadTickerMap } from "@/lib/sec";
import type { IpoDeal, IpoSourceStatus } from "@/lib/types";

const IPO_FORMS = new Set(["S-1", "S-1/A", "F-1", "F-1/A", "S-11", "S-11/A"]);

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[$,]/g, "").trim();
    if (!cleaned || cleaned === "N/A") return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text !== "N/A" ? text : null;
}

function msToDate(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value <= 0 || value < -62000000000000) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function normalizeDate(value: string | null): string | null {
  if (!value) return null;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!us) return value;
  return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
}

function groupFromStatus(status: string): IpoDeal["statusGroup"] {
  const s = status.toLowerCase();
  if (s.includes("withdraw") || s.includes("postpone") || s.includes("撤回") || s.includes("推迟")) {
    return "withdrawn";
  }
  if (s.includes("price") || s.includes("定价") || s.includes("listed")) return "priced";
  if (s.includes("file") || s.includes("递交") || s.includes("申报")) return "filed";
  if (s.includes("expect") || s.includes("upcoming") || s.includes("即将")) return "upcoming";
  return "other";
}

function publicSourceError(source: string, error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  if (/fetch failed|aborted|timeout|network|HTTP 0/i.test(raw) || !raw) {
    return `${source}这次没有连上。`;
  }
  if (/[\u4e00-\u9fff]/.test(raw)) return raw;
  return `${source}暂时不可用。`;
}

function sourceMatches(sourceName: string, dealSource: string): boolean {
  if (sourceName.includes("424B4")) return dealSource.includes("424B4");
  if (sourceName.includes("S-1")) return dealSource.includes("SEC EDGAR") && !dealSource.includes("424B4");
  if (sourceName.includes("Nasdaq")) return dealSource.includes("Nasdaq");
  if (sourceName.includes("NYSE")) return dealSource.includes("NYSE");
  return dealSource.includes(sourceName);
}

function dealDate(deal: IpoDeal): string {
  return deal.pricedDate || deal.expectedDate || deal.filedDate || "";
}

function nameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(incorporated|inc|corp|corporation|ltd|limited|co|company|plc|holdings?|group)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function preferTicker(current: string | null, next: string | null): string | null {
  if (!current) return next;
  if (!next) return current;
  if (current.endsWith("W") && !next.endsWith("W")) return next;
  return current;
}

function dealKeys(deal: IpoDeal): string[] {
  const keys = [`n:${nameKey(deal.companyName)}`];
  if (deal.ticker) keys.unshift(`t:${deal.ticker.replace(/W$/i, "")}`);
  return keys;
}

function mergeDeals(rows: IpoDeal[]): IpoDeal[] {
  const merged = new Map<string, IpoDeal>();
  const find = (row: IpoDeal) => {
    for (const key of dealKeys(row)) {
      const hit = merged.get(key);
      if (hit) return hit;
    }
    return undefined;
  };
  const remember = (deal: IpoDeal) => {
    for (const key of dealKeys(deal)) merged.set(key, deal);
  };
  for (const row of rows) {
    const prev = find(row);
    if (!prev) {
      remember(row);
      continue;
    }
    const primary = prev.source === "SEC EDGAR" && row.source !== "SEC EDGAR" ? row : prev;
    const secondary = primary === prev ? row : prev;
    const withdrawn = prev.statusGroup === "withdrawn" || row.statusGroup === "withdrawn";
    const priced = !withdrawn && (prev.statusGroup === "priced" || row.statusGroup === "priced");
    const filedDate = [prev.filedDate, row.filedDate].filter(Boolean).sort().at(-1) || null;
    const next: IpoDeal = {
      ...primary,
      companyName: primary.companyName || secondary.companyName,
      ticker: preferTicker(primary.ticker, secondary.ticker),
      exchange: primary.exchange || secondary.exchange,
      priceRange: primary.priceRange || secondary.priceRange,
      offerPrice: primary.offerPrice ?? secondary.offerPrice,
      sharesOffered: primary.sharesOffered ?? secondary.sharesOffered,
      dealSize: primary.dealSize ?? secondary.dealSize,
      expectedDate: primary.expectedDate || secondary.expectedDate,
      pricedDate: primary.pricedDate || secondary.pricedDate,
      filedDate,
      statusGroup: withdrawn ? "withdrawn" : priced ? "priced" : primary.statusGroup,
      status: withdrawn ? "推迟或撤回" : priced ? "已定价" : primary.status,
      industry: primary.industry || secondary.industry,
      underwriters: primary.underwriters || secondary.underwriters,
      filingUrl: primary.filingUrl || secondary.filingUrl,
      note: primary.note || secondary.note,
      source: primary.source === secondary.source ? primary.source : `${primary.source} · ${secondary.source}`,
    };
    for (const [key, value] of [...merged.entries()]) {
      if (value === prev) merged.delete(key);
    }
    remember(next);
  }
  return [...new Set(merged.values())];
}

function sortDeals(rows: IpoDeal[]): IpoDeal[] {
  const rank: Record<IpoDeal["statusGroup"], number> = {
    priced: 0,
    upcoming: 1,
    filed: 2,
    other: 3,
    withdrawn: 4,
  };
  return [...rows].sort((a, b) => {
    const group = rank[a.statusGroup] - rank[b.statusGroup];
    if (group !== 0) return group;
    return dealDate(b).localeCompare(dealDate(a));
  });
}

function inMonth(deal: IpoDeal, month: string): boolean {
  const date = dealDate(deal);
  if (!date) return deal.statusGroup === "upcoming";
  return date.startsWith(month);
}

function monthRange(month: string): { start: string; end: string } {
  const [year, mon] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

async function fetchNasdaqCalendar(month: string): Promise<IpoDeal[]> {
  const url = `https://api.nasdaq.com/api/ipo/calendar?date=${encodeURIComponent(month)}`;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const result = await fetchJson<{
        data?: Record<string, { rows?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>;
      }>(url, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "application/json, text/plain, */*",
          Origin: "https://www.nasdaq.com",
          Referer: "https://www.nasdaq.com/market-activity/ipos",
        },
        timeoutMs: 15000,
      });
      if (result.status !== 200 || !result.json?.data) {
        throw new Error(`Nasdaq IPO 日历暂时不可用（HTTP ${result.status || "超时"}）。`);
      }
      const deals: IpoDeal[] = [];
      const groups: Array<[string, IpoDeal["statusGroup"]]> = [
        ["upcoming", "upcoming"],
        ["priced", "priced"],
        ["filed", "filed"],
        ["withdrawn", "withdrawn"],
      ];
      for (const [key, statusGroup] of groups) {
        const bucket = result.json.data[key];
        const rows = Array.isArray(bucket) ? bucket : bucket?.rows || [];
        for (const row of rows) {
          const ticker = asText(row.proposedTickerSymbol) || asText(row.symbol);
          const company = asText(row.companyName) || asText(row.company) || "未命名公司";
          deals.push({
            id: `nasdaq-${key}-${ticker || company}-${asText(row.expectedPriceDate) || asText(row.pricedDate) || ""}`,
            companyName: company,
            ticker,
            exchange: asText(row.proposedExchange) || asText(row.exchange),
            priceRange: asText(row.proposedSharePrice) || asText(row.priceRange),
            offerPrice: asNumber(row.pricedSharePrice) ?? asNumber(row.offerPrice) ?? asNumber(row.proposedSharePrice),
            sharesOffered: asNumber(row.sharesOffered),
            dealSize: asNumber(row.dollarValueOfSharesOffered) ?? asNumber(row.dealSize),
            expectedDate: normalizeDate(asText(row.expectedPriceDate) || asText(row.expectedDate)),
            pricedDate: normalizeDate(asText(row.pricedDate)),
            filedDate: normalizeDate(asText(row.filedDate)),
            status: statusGroup === "priced" ? "已定价" : statusGroup === "upcoming" ? "即将上市" : statusGroup === "withdrawn" ? "推迟或撤回" : "已递交",
            statusGroup,
            industry: asText(row.industry),
            underwriters: asText(row.leadUnderwriters) || asText(row.underwriters),
            source: "Nasdaq IPO Calendar",
            filingUrl: "https://www.nasdaq.com/market-activity/ipos",
            note: null,
          });
        }
      }
      return deals;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Nasdaq IPO 日历暂时不可用。");
}

async function fetchNyseCalendar(): Promise<{ deals: IpoDeal[]; updated: string | null }> {
  const result = await fetchJson<{
    formattedLastUpdated?: string;
    calendarList?: Array<Record<string, unknown>>;
  }>("https://www.nyse.com/api/ipo-center/calendar", {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "application/json",
    },
    timeoutMs: 12000,
  });
  if (result.status !== 200 || !result.json?.calendarList) {
    throw new Error(`NYSE IPO 日历暂时不可用（HTTP ${result.status}）。`);
  }

  const deals = result.json.calendarList.map((row, index) => {
    const status = asText(row.deal_status_desc) || "未知";
    const withdrawnNote = asText(row.withdrawn_postponed_txt);
    const postponed = Boolean(withdrawnNote) || Boolean(msToDate(row.withdrawn_postponed_dt));
    const statusGroup = postponed ? "withdrawn" : groupFromStatus(status);
    const offerPrice = asNumber(row.offer_px_usd);
    return {
      id: `nyse-${asText(row.symbol) || index}`,
      companyName: asText(row.issuer_nm) || "未命名公司",
      ticker: asText(row.symbol),
      exchange: asText(row.custom_group_exchange_nm),
      priceRange: asText(row.current_file_price_range_usd),
      offerPrice: offerPrice && offerPrice > 0 ? offerPrice : null,
      sharesOffered: asNumber(row.current_shares_filed) ?? asNumber(row.offer_size_inc_shoe_qty),
      dealSize:
        asNumber(row.current_filed_proceeds_with_overallotment_usd_amt) ??
        asNumber(row.offer_greenshoe_inc_proceeds_usd_amt),
      expectedDate: normalizeDate(asText(row.expected_dt_report)),
      pricedDate: msToDate(row.price_dt),
      filedDate: msToDate(row.init_file_dt),
      status: postponed ? "推迟或撤回" : statusGroup === "priced" ? "已定价" : "已递交",
      statusGroup,
      industry: asText(row.custom_group_industry_nm),
      underwriters: asText(row.bookrunners_parentCode),
      source: "NYSE IPO Center",
      filingUrl: asText(row.symbol)
        ? `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&ticker=${encodeURIComponent(String(row.symbol))}&owner=exclude&count=10`
        : null,
      note: withdrawnNote,
    } satisfies IpoDeal;
  });

  return { deals, updated: result.json.formattedLastUpdated || null };
}

async function fetchSecIpoFilings(): Promise<IpoDeal[]> {
  const [s1, f1] = await Promise.all([fetchSecCurrentFilings("S-1"), fetchSecCurrentFilings("F-1")]);
  let tickerByCik: Record<string, string> = {};
  try {
    const map = await loadTickerMap();
    for (const [ticker, info] of Object.entries(map)) {
      const prev = tickerByCik[info.cik];
      if (!prev || (prev.endsWith("W") && !ticker.endsWith("W"))) tickerByCik[info.cik] = ticker;
    }
  } catch {
    tickerByCik = {};
  }

  return [...s1, ...f1]
    .filter((item) => IPO_FORMS.has(item.form))
    .map((item) => {
      const ticker = item.cik ? tickerByCik[item.cik] || null : null;
      return {
        id: `sec-${item.accessionNumber || item.url}`,
        companyName: item.companyName || "未命名公司",
        ticker,
        exchange: null,
        priceRange: null,
        offerPrice: null,
        sharesOffered: null,
        dealSize: null,
        expectedDate: null,
        pricedDate: null,
        filedDate: item.filedAt,
        status: "已递交",
        statusGroup: "filed" as const,
        industry: null,
        underwriters: null,
        source: "SEC EDGAR",
        filingUrl: item.url,
        note: `SEC 表格 ${item.form}。价格和规模以正式招股书为准。`,
      } satisfies IpoDeal;
    });
}

function parseDisplayName(display: string): { companyName: string; ticker: string | null } {
  const ticker = display.match(/\(([A-Z][A-Z0-9.]{0,6})(?:,|\))/)?.[1] || null;
  const companyName = display.replace(/\s*\(.*$/, "").replace(/\s+/g, " ").trim();
  return { companyName: companyName || display, ticker };
}

function looksLikeIpoProspectus(text: string): boolean {
  const head = text.slice(0, 7000).toLowerCase();
  if (!head.includes("initial public offering")) return false;
  if (head.includes("selling stockholder") || head.includes("selling shareholder")) return false;
  if (head.includes("resale")) return false;
  if (head.includes("our common stock is listed") || head.includes("our ordinary shares are listed")) return false;
  return true;
}

function prospectusPrice(text: string): number | null {
  const match = text.match(/initial public offering price[^$]{0,80}\$\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (!match) return null;
  const price = Number(match[1]);
  return Number.isFinite(price) ? price : null;
}

async function prospectusText(cik: string, accession: string): Promise<string | null> {
  const cikNum = String(Number(cik));
  const compact = accession.replace(/-/g, "");
  const indexUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${compact}/${accession}-index.html`;
  const index = await fetchText(indexUrl, {
    headers: { "User-Agent": SEC_UA, Accept: "text/html" },
    timeoutMs: 15000,
  });
  if (index.status !== 200) return null;
  const links = [...index.text.matchAll(/href="(\/Archives\/edgar\/data\/[^"]+\.htm)"/gi)].map((match) => match[1]);
  const doc = links.find((link) => !/index/i.test(link));
  if (!doc) return null;
  const page = await fetchText(`https://www.sec.gov${doc}`, {
    headers: { "User-Agent": SEC_UA, Accept: "text/html" },
    timeoutMs: 20000,
  });
  if (page.status !== 200) return null;
  return page.text.replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ");
}

async function fetchSecPricedIpos(month: string): Promise<IpoDeal[]> {
  const key = `ipo:sec-priced:${month}`;
  const cached = cacheGet<IpoDeal[]>(key);
  if (cached) return cached;
  const { start, end } = monthRange(month);
  const query = new URLSearchParams({
    q: '"initial public offering"',
    forms: "424B4",
    dateRange: "custom",
    startdt: start,
    enddt: end,
  });
  const result = await fetchJson<{
    hits?: { hits?: Array<{ _source?: { ciks?: string[]; display_names?: string[]; file_date?: string; adsh?: string } }> };
  }>(`https://efts.sec.gov/LATEST/search-index?${query.toString()}`, {
    headers: { "User-Agent": SEC_UA, Accept: "application/json" },
    timeoutMs: 20000,
  });
  if (result.status !== 200 || !result.json?.hits?.hits) {
    throw new Error("SEC 最终招股书检索暂时不可用。");
  }

  const deals: IpoDeal[] = [];
  for (const hit of result.json.hits.hits.slice(0, 24)) {
    const source = hit._source;
    const cik = source?.ciks?.[0];
    const accession = source?.adsh;
    const display = source?.display_names?.[0];
    if (!cik || !accession || !display || !source.file_date) continue;
    const text = await prospectusText(cik, accession);
    if (!text || !looksLikeIpoProspectus(text)) continue;
    const parsed = parseDisplayName(display);
    const price = prospectusPrice(text);
    deals.push({
      id: `sec-ipo-${accession}`,
      companyName: parsed.companyName,
      ticker: parsed.ticker,
      exchange: null,
      priceRange: price != null ? String(price) : null,
      offerPrice: price,
      sharesOffered: null,
      dealSize: null,
      expectedDate: null,
      pricedDate: source.file_date,
      filedDate: source.file_date,
      status: "已定价",
      statusGroup: "priced",
      industry: null,
      underwriters: null,
      source: "SEC EDGAR 424B4",
      filingUrl: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession.replace(/-/g, "")}/${accession}-index.html`,
      note: "来自 SEC 最终招股书。日期是这份招股书的提交日。发行价只在招股书写明时显示。",
    });
  }
  cacheSet(key, deals, 30 * 60 * 1000);
  return deals;
}

export async function loadIpoBoard(month: string): Promise<{
  deals: IpoDeal[];
  sources: IpoSourceStatus[];
  nyseUpdated: string | null;
}> {
  const key = `ipo:v2:${month}`;
  const cached = cacheGet<{
    deals: IpoDeal[];
    sources: IpoSourceStatus[];
    nyseUpdated: string | null;
  }>(key);
  if (cached) return cached;

  const sources: IpoSourceStatus[] = [];
  const deals: IpoDeal[] = [];
  let nyseUpdated: string | null = null;
  let nasdaqOk = false;

  const nasdaqStarted = nowIso();
  try {
    const nasdaq = await fetchNasdaqCalendar(month);
    nasdaqOk = true;
    deals.push(...nasdaq);
    sources.push({
      name: "Nasdaq IPO Calendar",
      ok: true,
      fetchedAt: nowIso(),
      error: null,
      count: nasdaq.length,
    });
  } catch (error) {
    sources.push({
      name: "Nasdaq IPO Calendar",
      ok: false,
      fetchedAt: nasdaqStarted,
      error: publicSourceError("纳斯达克新股日历", error),
      count: 0,
    });
  }

  try {
    const nyse = await fetchNyseCalendar();
    nyseUpdated = nyse.updated;
    deals.push(...nyse.deals);
    sources.push({
      name: "NYSE IPO Center",
      ok: true,
      fetchedAt: nowIso(),
      error: null,
      count: nyse.deals.length,
    });
  } catch (error) {
    sources.push({
      name: "NYSE IPO Center",
      ok: false,
      fetchedAt: nowIso(),
      error: publicSourceError("纽交所新股日历", error),
      count: 0,
    });
  }

  try {
    const sec = await fetchSecIpoFilings();
    deals.push(...sec);
    sources.push({
      name: "SEC EDGAR S-1 / F-1",
      ok: true,
      fetchedAt: nowIso(),
      error: null,
      count: sec.length,
    });
  } catch (error) {
    sources.push({
      name: "SEC EDGAR S-1 / F-1",
      ok: false,
      fetchedAt: nowIso(),
      error: publicSourceError("SEC 新股申报", error),
      count: 0,
    });
  }

  if (!nasdaqOk) {
    try {
      const priced = await fetchSecPricedIpos(month);
      deals.push(...priced);
      sources.push({
        name: "SEC EDGAR 424B4",
        ok: true,
        fetchedAt: nowIso(),
        error: null,
        count: priced.length,
      });
    } catch (error) {
      sources.push({
        name: "SEC EDGAR 424B4",
        ok: false,
        fetchedAt: nowIso(),
        error: publicSourceError("SEC 最终招股书", error),
        count: 0,
      });
    }
  }

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 365);
  const cutoffKey = cutoff.toISOString().slice(0, 10);
  const visible = sortDeals(mergeDeals(deals)).filter((deal) => {
    if (!inMonth(deal, month)) return false;
    if (deal.statusGroup === "withdrawn" && dealDate(deal) && dealDate(deal) < cutoffKey) return false;
    return true;
  });

  const counted = sources.map((source) => ({
    ...source,
    count: source.ok ? visible.filter((deal) => sourceMatches(source.name, deal.source)).length : 0,
  }));
  const payload = { deals: visible, sources: counted, nyseUpdated };
  cacheSet(key, payload, 5 * 60 * 1000);
  return payload;
}
