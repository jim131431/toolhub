import { readFile } from "fs/promises";
import path from "path";
import { cacheGet, cacheSet } from "@/lib/cache";
import { BROWSER_UA, fetchText } from "@/lib/http";
import {
  normalizeSnapshot,
  type LiveHeadline,
  type XNewsSnapshot,
  type XPost,
} from "@/lib/xnews-shared";

export async function loadSeedSnapshot(): Promise<XNewsSnapshot> {
  const file = path.join(process.cwd(), "data", "x_finance_news.json");
  const raw = await readFile(file, "utf8");
  return normalizeSnapshot(JSON.parse(raw));
}

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRss(xml: string, source: string, chinese: boolean): LiveHeadline[] {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
  return items
    .slice(0, 12)
    .map((match, index) => {
      const block = match[1];
      const title = decodeXml(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "");
      const url = decodeXml(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "");
      const publishedAt = decodeXml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "") || null;
      return {
        id: `${source}-${index}-${url || title}`,
        title,
        titleZh: chinese ? title : null,
        translated: false,
        url,
        source,
        publishedAt,
      };
    })
    .filter((item) => item.title && item.url.startsWith("http"));
}

const RSS_FEEDS = [
  {
    name: "华尔街见闻",
    url: "https://dedicated.wallstreetcn.com/rss.xml",
    chinese: true,
  },
  {
    name: "Google 新闻 · 美股",
    url: "https://news.google.com/rss/search?q=%E7%BE%8E%E8%82%A1%20when:1d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
    chinese: true,
  },
  {
    name: "Yahoo Finance",
    url: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=SPY,QQQ,AAPL,NVDA&region=US&lang=en-US",
    chinese: false,
  },
  {
    name: "CNBC",
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114",
    chinese: false,
  },
  {
    name: "MarketWatch",
    url: "https://feeds.content.dowjones.io/public/rss/mw_topstories",
    chinese: false,
  },
] as const;

async function translateToZh(text: string): Promise<string | null> {
  const key = `zh:${text}`;
  const cached = cacheGet<string>(key);
  if (cached) return cached;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=${encodeURIComponent(text.slice(0, 450))}`;
    const result = await fetchText(url, {
      headers: { "User-Agent": BROWSER_UA, Accept: "application/json" },
      timeoutMs: 5000,
    });
    if (result.status !== 200) return null;
    const parsed = JSON.parse(result.text) as Array<Array<[string]>>;
    const zh = (parsed?.[0] || []).map((part) => part?.[0] || "").join("").trim();
    if (!zh || zh === text) return null;
    cacheSet(key, zh, 12 * 60 * 60 * 1000);
    return zh;
  } catch {
    return null;
  }
}

async function mapPool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    out.push(...(await Promise.all(chunk.map(worker))));
  }
  return out;
}

async function loadJin10(): Promise<LiveHeadline[]> {
  const result = await fetchText("https://www.jin10.com/flash_newest.js", {
    headers: { "User-Agent": BROWSER_UA, Accept: "*/*" },
    timeoutMs: 6000,
  });
  if (result.status !== 200 || !result.text.includes("newest")) {
    throw new Error("金十数据这次没有更新。");
  }
  const jsonText = result.text.replace(/^[\s\S]*?=\s*/, "").replace(/;\s*$/, "");
  const rows = JSON.parse(jsonText) as Array<{ id?: string; time?: string; data?: { content?: string; title?: string } }>;
  return rows
    .map((row, index) => {
      const content = (row.data?.content || row.data?.title || "").replace(/\s+/g, " ").trim();
      const bracket = content.match(/【([^】]+)】/);
      const headline = (bracket?.[1] || content.split(/[。！？]/)[0] || content).slice(0, 72);
      const time = row.time ? `${row.time.replace(" ", "T")}+08:00` : null;
      return {
        id: `jin10-${row.id || index}`,
        title: headline,
        titleZh: headline,
        translated: false,
        url: "https://www.jin10.com/",
        source: "金十数据",
        publishedAt: time,
      };
    })
    .filter((item) => /[\u4e00-\u9fff]/.test(item.title))
    .slice(0, 10);
}

export async function translatePosts(posts: XPost[]): Promise<XPost[]> {
  return mapPool(posts, 4, async (post) => {
    const zh = await translateToZh(post.text);
    return zh ? { ...post, zh_text: zh } : { ...post, zh_text: null };
  });
}

export async function loadLiveHeadlines(): Promise<{
  headlines: LiveHeadline[];
  sources: Array<{ name: string; ok: boolean; error: string | null; count: number }>;
}> {
  const cached = cacheGet<{
    headlines: LiveHeadline[];
    sources: Array<{ name: string; ok: boolean; error: string | null; count: number }>;
  }>("rss:live:v2");
  if (cached) return cached;

  const sources: Array<{ name: string; ok: boolean; error: string | null; count: number }> = [];
  const headlines: LiveHeadline[] = [];

  try {
    const rows = await loadJin10();
    headlines.push(...rows);
    sources.push({ name: "金十数据", ok: true, error: null, count: rows.length });
  } catch {
    sources.push({ name: "金十数据", ok: false, error: "金十数据这次没有更新。", count: 0 });
  }

  for (const feed of RSS_FEEDS) {
    try {
      const result = await fetchText(feed.url, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "application/rss+xml, application/xml, text/xml, */*",
        },
        timeoutMs: 6000,
      });
      if (result.status !== 200 || !result.text.includes("<item")) {
        throw new Error("unavailable");
      }
      const rows = parseRss(result.text, feed.name, feed.chinese);
      headlines.push(...rows);
      sources.push({ name: feed.name, ok: true, error: null, count: rows.length });
    } catch {
      sources.push({
        name: feed.name,
        ok: false,
        error: `${feed.name}这次没有更新。`,
        count: 0,
      });
    }
  }

  const english = headlines.filter((item) => !item.titleZh);
  const translated = await mapPool(english, 4, async (item) => {
    const zh = await translateToZh(item.title);
    return zh ? { ...item, titleZh: zh, translated: true } : item;
  });
  const translatedById = new Map(translated.map((item) => [item.id, item]));
  const merged = headlines.map((item) => translatedById.get(item.id) || item);
  const rank = (item: LiveHeadline) => {
    if (item.source.includes("美股")) return 0;
    if (item.source === "华尔街见闻") return 1;
    if (item.translated) return 2;
    return 3;
  };
  merged.sort((a, b) => rank(a) - rank(b) || Date.parse(b.publishedAt || "") - Date.parse(a.publishedAt || ""));

  const payload = { headlines: merged, sources };
  cacheSet("rss:live:v2", payload, 90_000);
  return payload;
}
