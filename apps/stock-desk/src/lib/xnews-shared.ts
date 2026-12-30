import { nowIso } from "@/lib/format";

export type XStory = {
  id: string;
  title: string;
  hook: string;
  summary: string;
  zh_title: string;
  zh_summary: string;
  category: string;
  keywords: string[];
  updated_at: string;
  url: string;
  tickers: string[];
};

export type XPost = {
  id: string;
  text: string;
  created_at: string;
  lang: string | null;
  zh_text?: string | null;
  url: string;
  tickers: string[];
  metrics: {
    bookmark_count: number;
    impression_count: number;
    like_count: number;
    quote_count: number;
    reply_count: number;
    retweet_count: number;
  };
  author: {
    id: string;
    name: string;
    username: string;
    verified: boolean;
    verified_type: string | null;
    profile_image_url: string | null;
    followers_count: number | null;
  };
};

export type LiveHeadline = {
  id: string;
  title: string;
  titleZh: string | null;
  translated: boolean;
  url: string;
  source: string;
  publishedAt: string | null;
};

export type XNewsSnapshot = {
  captured_at: string;
  source: string;
  stories_count: number;
  posts_count: number;
  stories: XStory[];
  posts: XPost[];
};

const TICKER_RE = /\$([A-Z]{1,5}(?:\.[A-Z])?)\b/g;

export function extractTickers(text: string, existing: string[] = []): string[] {
  const found = new Set(existing.map((item) => item.toUpperCase()));
  for (const match of text.toUpperCase().matchAll(TICKER_RE)) {
    found.add(match[1]);
  }
  return [...found];
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function unescapeHtml(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export function isBareUrlPost(text: string): boolean {
  return !text.replace(/https?:\/\/\S+/g, "").trim();
}

export function normalizeSnapshot(input: unknown): XNewsSnapshot {
  if (!input || typeof input !== "object") {
    throw new Error("X 快讯文件不是有效的 JSON 对象。");
  }
  const row = input as Record<string, unknown>;
  const storiesRaw = Array.isArray(row.stories) ? row.stories : [];
  const postsRaw = Array.isArray(row.posts) ? row.posts : [];
  if (!storiesRaw.length && !postsRaw.length) {
    throw new Error("JSON 里没有 stories 或 posts。");
  }

  const stories: XStory[] = storiesRaw.map((item, index) => {
    const story = (item || {}) as Record<string, unknown>;
    const title = unescapeHtml(asString(story.title));
    const hook = unescapeHtml(asString(story.hook));
    const summary = unescapeHtml(asString(story.summary));
    const zhTitle = unescapeHtml(asString(story.zh_title));
    const zhSummary = unescapeHtml(asString(story.zh_summary));
    const url = asString(story.url);
    if (!title || !url.startsWith("https://x.com/")) {
      throw new Error(`第 ${index + 1} 条专题缺少标题或有效的 x.com 链接。`);
    }
    return {
      id: asString(story.id, `story-${index}`),
      title,
      hook,
      summary,
      zh_title: zhTitle,
      zh_summary: zhSummary,
      category: asString(story.category, "News"),
      keywords: Array.isArray(story.keywords) ? story.keywords.map(String) : [],
      updated_at: asString(story.updated_at),
      url,
      tickers: extractTickers(`${title} ${hook} ${summary} ${zhTitle} ${zhSummary}`),
    };
  });

  const posts: XPost[] = [];
  postsRaw.forEach((item, index) => {
    const post = (item || {}) as Record<string, unknown>;
    const author = (post.author || {}) as Record<string, unknown>;
    const metrics = (post.metrics || {}) as Record<string, unknown>;
    const text = unescapeHtml(asString(post.text));
    const url = asString(post.url);
    const username = asString(author.username);
    if (!text || !url.startsWith("https://x.com/") || !username) {
      throw new Error(`第 ${index + 1} 条帖子缺少正文、作者或有效的 x.com 链接。`);
    }
    if (isBareUrlPost(text)) return;
    const existing = Array.isArray(post.tickers) ? post.tickers.map(String) : [];
    posts.push({
      id: asString(post.id, `post-${index}`),
      text,
      created_at: asString(post.created_at),
      lang: typeof post.lang === "string" ? post.lang : null,
      url,
      tickers: extractTickers(text, existing),
      metrics: {
        bookmark_count: asNumber(metrics.bookmark_count),
        impression_count: asNumber(metrics.impression_count),
        like_count: asNumber(metrics.like_count),
        quote_count: asNumber(metrics.quote_count),
        reply_count: asNumber(metrics.reply_count),
        retweet_count: asNumber(metrics.retweet_count),
      },
      author: {
        id: asString(author.id),
        name: asString(author.name, username),
        username,
        verified: Boolean(author.verified),
        verified_type: typeof author.verified_type === "string" ? author.verified_type : null,
        profile_image_url: typeof author.profile_image_url === "string" ? author.profile_image_url : null,
        followers_count: typeof author.followers_count === "number" ? author.followers_count : null,
      },
    });
  });

  if (!stories.length && !posts.length) {
    throw new Error("JSON 里没有可展示的专题或帖子。");
  }

  stories.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  posts.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return {
    captured_at: asString(row.captured_at, nowIso()),
    source: asString(row.source, "X snapshot"),
    stories_count: stories.length,
    posts_count: posts.length,
    stories,
    posts,
  };
}

export function snapshotTime(value: string | null | undefined): number {
  const time = Date.parse(value || "");
  return Number.isFinite(time) ? time : 0;
}

export function accountsInFeed(posts: XPost[]): string[] {
  return [...new Set(posts.map((post) => post.author.username).filter(Boolean))].sort();
}
