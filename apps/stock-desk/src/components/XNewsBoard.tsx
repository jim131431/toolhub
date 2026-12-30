"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StatusNotice } from "@/components/StatusNotice";
import { fetchLocal } from "@/lib/clientFetch";
import { formatBeijing, formatCompactCount } from "@/lib/format";
import {
  accountsInFeed,
  normalizeSnapshot,
  snapshotTime,
  type LiveHeadline,
  type XPost,
  type XStory,
} from "@/lib/xnews-shared";

const STORE_KEY = "us-stock-desk-x-news-v2";

type NewsResponse = {
  ok: boolean;
  source: string;
  fetchedAt: string;
  error?: string;
  data?: {
    capturedAt: string;
    source: string;
    stories: XStory[];
    posts: XPost[];
    liveHeadlines: LiveHeadline[];
    liveSources: Array<{ name: string; ok: boolean; error: string | null; count: number }>;
  };
};

export function XNewsBoard() {
  const [stories, setStories] = useState<XStory[]>([]);
  const [posts, setPosts] = useState<XPost[]>([]);
  const [live, setLive] = useState<LiveHeadline[]>([]);
  const [liveSources, setLiveSources] = useState<Array<{ name: string; ok: boolean; error: string | null; count: number }>>([]);
  const [capturedAt, setCapturedAt] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"stories" | "posts" | "live">("live");
  const [usingImport, setUsingImport] = useState(false);
  const [account, setAccount] = useState("all");
  const [ticker, setTicker] = useState("all");
  const [query, setQuery] = useState("");
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const saved = window.localStorage.getItem(STORE_KEY);
    void (async () => {
      const res = await fetchLocal("/api/x-news");
      const json = (await res.json()) as NewsResponse;
      if (!json.ok || !json.data) {
        setError(json.error || "X 金融快讯暂时无法加载。");
        return;
      }
      setLive(json.data.liveHeadlines || []);
      setLiveSources(json.data.liveSources || []);
      if (saved) {
        try {
          const imported = normalizeSnapshot(JSON.parse(saved));
          if (snapshotTime(imported.captured_at) > snapshotTime(json.data.capturedAt)) {
            setStories(imported.stories);
            setPosts(imported.posts);
            setCapturedAt(imported.captured_at);
            setUsingImport(true);
            return;
          }
        } catch {
          window.localStorage.removeItem(STORE_KEY);
        }
      }
      setStories(json.data.stories);
      setPosts(json.data.posts);
      setCapturedAt(json.data.capturedAt);
      setUsingImport(false);
    })();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void (async () => {
        const res = await fetchLocal("/api/x-news");
        const json = (await res.json()) as NewsResponse;
        if (json.ok && json.data) {
          setLive(json.data.liveHeadlines || []);
          setLiveSources(json.data.liveSources || []);
        }
      })();
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const accounts = useMemo(() => accountsInFeed(posts), [posts]);

  useEffect(() => {
    if (account !== "all" && !accounts.includes(account)) setAccount("all");
  }, [account, accounts]);

  const tickers = useMemo(() => {
    const set = new Set<string>();
    for (const story of stories) story.tickers.forEach((item) => set.add(item));
    for (const post of posts) post.tickers.forEach((item) => set.add(item));
    return [...set].sort();
  }, [posts, stories]);

  const filteredStories = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stories.filter((story) => {
      if (ticker !== "all" && !story.tickers.includes(ticker)) return false;
      if (!q) return true;
      return `${story.zh_title} ${story.zh_summary} ${story.title} ${story.hook} ${story.summary}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, stories, ticker]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (account !== "all" && post.author.username !== account) return false;
      if (ticker !== "all" && !post.tickers.includes(ticker)) return false;
      if (!q) return true;
      return `${post.text} ${post.zh_text || ""} ${post.author.username} ${post.author.name}`.toLowerCase().includes(q);
    });
  }, [account, posts, query, ticker]);

  function applyImport(text: string) {
    try {
      const snapshot = normalizeSnapshot(JSON.parse(text));
      window.localStorage.setItem(STORE_KEY, JSON.stringify(snapshot));
      setStories(snapshot.stories);
      setPosts(snapshot.posts);
      setCapturedAt(snapshot.captured_at);
      setUsingImport(true);
      setImportMsg(`已载入 ${snapshot.stories.length} 条专题和 ${snapshot.posts.length} 条帖子。`);
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : "导入失败。");
    }
  }

  async function onFile(file: File | null) {
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    applyImport(text);
  }

  function resetSeed() {
    window.localStorage.removeItem(STORE_KEY);
    window.location.reload();
  }

  return (
    <div className="space-y-3">
      <section className="panel p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">财经快讯</h1>
            <p className="mt-1 text-sm text-slate-400">中文财经会自动更新。X 专题和帖子单独标明来源，并附中文说明。</p>
            <p className="num mt-2 text-[11px] text-slate-500">
              X 采集时间 · {formatBeijing(capturedAt)}
              {usingImport ? " · 当前显示你导入的较新快讯" : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ["live", "中文财经"],
              ["stories", "X 热点专题"],
              ["posts", "X 华尔街帖子"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as typeof tab)}
                className={`rounded-md px-3 py-1.5 text-xs ${
                  tab === id ? "bg-sky-400/10 text-sky-200" : "bg-white/[0.03] text-slate-400"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {error ? <StatusNotice title="X 金融快讯暂时无法加载" detail={error} tone="error" /> : null}

      {tab !== "live" ? (
      <section className="panel p-3">
        <div className="flex flex-col gap-2 lg:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索关键词"
            className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm"
          />
          <select
            value={account}
            onChange={(e) => setAccount(e.target.value)}
            className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm"
          >
            <option value="all">全部账号</option>
            {accounts.map((item) => (
              <option key={item} value={item}>
                @{item}
              </option>
            ))}
          </select>
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm"
          >
            <option value="all">全部 $TICKER</option>
            {tickers.map((item) => (
              <option key={item} value={item}>
                ${item}
              </option>
            ))}
          </select>
        </div>
      </section>
      ) : null}

      {tab === "stories" ? (
        <section className="grid gap-3 lg:grid-cols-2">
          {filteredStories.map((story) => (
            <article key={story.id} className="panel p-4">
              <div className="flex items-center justify-between gap-3 text-[11px] text-slate-500">
                <span>{story.category === "News" ? "市场" : story.category}</span>
                <span className="num">{formatBeijing(story.updated_at)}</span>
              </div>
              <h2 className="mt-2 text-base font-semibold leading-6">{story.zh_title || story.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">{story.zh_summary || story.hook}</p>
              {story.zh_title ? (
                <p className="mt-2 text-xs leading-5 text-slate-500">{story.title}</p>
              ) : null}
              {expanded[story.id] ? (
                <p className="mt-2 text-xs leading-5 text-slate-500">{story.summary}</p>
              ) : null}
              <div className="mt-2 flex flex-col items-start gap-1">
                {story.summary ? (
                  <button
                    type="button"
                    className="text-xs text-slate-500 hover:text-slate-300"
                    onClick={() => setExpanded((prev) => ({ ...prev, [story.id]: !prev[story.id] }))}
                  >
                    {expanded[story.id] ? "收起英文摘要" : "展开英文摘要"}
                  </button>
                ) : null}
                <TickerRow tickers={story.tickers} />
                <a
                  href={story.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-sky-300"
                >
                  打开 X 原文
                </a>
              </div>
            </article>
          ))}
          {!filteredStories.length ? (
            <div className="panel p-4 text-sm text-slate-400">当前筛选下没有专题。</div>
          ) : null}
        </section>
      ) : null}

      {tab === "posts" ? (
        <section className="space-y-2">
          {filteredPosts.map((post) => (
            <article key={post.id} className="panel p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs text-slate-300">
                  {(post.author.name || post.author.username || "?").slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{post.author.name}</span>
                    <span className="text-slate-500">@{post.author.username}</span>
                    <span className="num text-[11px] text-slate-500">{formatBeijing(post.created_at)}</span>
                  </div>
                  {post.zh_text ? (
                    <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-slate-200">{post.zh_text}</p>
                  ) : null}
                  <p className={`mt-2 break-words whitespace-pre-wrap text-sm leading-6 ${post.zh_text ? "text-xs text-slate-500" : "text-slate-200"}`}>
                    {post.zh_text ? `自动翻译 · 原文 ${post.text}` : post.text}
                  </p>
                  <TickerRow tickers={post.tickers} />
                  <div className="num mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
                    <span>赞 {formatCompactCount(post.metrics.like_count)}</span>
                    <span>转发 {formatCompactCount(post.metrics.retweet_count)}</span>
                    <span>回复 {formatCompactCount(post.metrics.reply_count)}</span>
                    <span>浏览 {formatCompactCount(post.metrics.impression_count)}</span>
                  </div>
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-block text-xs text-sky-300"
                  >
                    打开 x.com 原文
                  </a>
                </div>
              </div>
            </article>
          ))}
          {!filteredPosts.length ? (
            <div className="panel p-4 text-sm text-slate-400">当前筛选下没有帖子。</div>
          ) : null}
        </section>
      ) : null}

      {tab === "live" ? (
        <section className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {liveSources.map((item) => (
              <div key={item.name} className="rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1 text-[11px]">
                <span className="text-slate-300">{item.name}</span>
                <span className={`ml-2 ${item.ok ? "text-[#10B981]" : "text-[#F59E0B]"}`}>
                  {item.ok ? `${item.count} 条` : item.error || "暂时无法更新"}
                </span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500">英文标题旁的中文是自动翻译，方便阅读。原文仍以来源页面为准。</p>
          <div className="panel divide-y divide-white/[0.07]">
            {live.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="block px-4 py-3 hover:bg-white/[0.03]"
              >
                <div className="text-sm leading-6">{item.titleZh || item.title}</div>
                {item.translated ? <div className="mt-1 text-xs leading-5 text-slate-500">自动翻译 · 原文 {item.title}</div> : null}
                <div className="num mt-1 text-[11px] text-slate-500">
                  {item.source} · {formatBeijing(item.publishedAt)}
                </div>
              </a>
            ))}
            {!live.length ? (
              <div className="px-4 py-3 text-sm text-slate-400">中文财经暂时没有新标题。可以稍后再看，或先阅读下方的 X 快讯。</div>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="panel p-4">
        <div className="text-sm font-medium">导入最新 X 快讯 JSON</div>
        <p className="mt-1 text-xs text-slate-500">粘贴或上传新的快讯文件，即可刷新本页专题与帖子。</p>
        <textarea
          className="mt-3 h-28 w-full rounded-md border border-white/[0.07] bg-[#111824] p-3 text-xs"
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder="粘贴 x_finance_news.json"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-sky-400/10 px-3 py-1.5 text-sm text-sky-200"
            onClick={() => applyImport(importText)}
          >
            导入文本
          </button>
          <label className="rounded-md bg-white/[0.04] px-3 py-1.5 text-sm">
            上传文件
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => void onFile(e.target.files?.[0] || null)}
            />
          </label>
          <button type="button" className="rounded-md px-3 py-1.5 text-sm text-slate-500" onClick={resetSeed}>
            恢复默认快讯
          </button>
        </div>
        {importMsg ? <p className="mt-2 text-sm text-sky-200">{importMsg}</p> : null}
      </section>
    </div>
  );
}

function TickerRow({ tickers }: { tickers: string[] }) {
  if (!tickers.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {tickers.map((item) => (
        <Link
          key={item}
          href={`/market?symbol=${item}`}
          className="num rounded border border-sky-400/20 bg-sky-400/10 px-1.5 py-0.5 text-[11px] text-sky-200"
        >
          ${item}
        </Link>
      ))}
    </div>
  );
}
