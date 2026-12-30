"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusNotice } from "@/components/StatusNotice";
import { TermTip } from "@/components/TermTip";
import { chineseLabel } from "@/lib/aliases";
import { changeClass, formatBeijing, formatPct, formatUsd } from "@/lib/format";
import { fetchLocal } from "@/lib/clientFetch";
import { loadBook, snapshotBook } from "@/lib/paper";
import { readWatchlist, toggleWatch, WATCH_EVENT } from "@/lib/watchlist";
import type { ChartPayload, IpoDeal, QuoteRow } from "@/lib/types";
import type { LiveHeadline, XStory } from "@/lib/xnews-shared";

const OVERVIEW_SYMBOLS = ["SPY", "QQQ", "IWM", "DIA", "SMH", "XLK", "NVDA", "AAPL"];

export function OverviewBoard() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [sparks, setSparks] = useState<Record<string, number[]>>({});
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [ipos, setIpos] = useState<IpoDeal[]>([]);
  const [ipoNote, setIpoNote] = useState<string | null>(null);
  const [stories, setStories] = useState<XStory[]>([]);
  const [liveNews, setLiveNews] = useState<LiveHeadline[]>([]);
  const [newsNote, setNewsNote] = useState<string | null>(null);
  const [deskSnap, setDeskSnap] = useState({ equity: 100000, exposurePct: 0, dayPnl: 0, positions: 0 });
  const [watch, setWatch] = useState<string[]>([]);
  const [watchQuotes, setWatchQuotes] = useState<QuoteRow[]>([]);

  useEffect(() => {
    void (async () => {
      const res = await fetchLocal(`/api/quotes?symbols=${OVERVIEW_SYMBOLS.join(",")}`);
      const json = (await res.json()) as { ok: boolean; data?: QuoteRow[]; error?: string };
      if (!json.ok || !json.data) {
        setQuoteError(json.error || "行情暂时不可用");
        return;
      }
      setQuotes(json.data);
    })();
    const sparkTimer = window.setTimeout(() => {
      void (async () => {
        const entries = await Promise.all(
          OVERVIEW_SYMBOLS.map(async (symbol) => {
            const res = await fetchLocal(`/api/chart?symbol=${symbol}&timeframe=5D`);
            const json = (await res.json()) as { ok: boolean; data?: ChartPayload };
            const closes = (json.data?.bars || []).map((bar) => bar.close).filter((value) => Number.isFinite(value));
            return [symbol, closes] as const;
          }),
        );
        setSparks(Object.fromEntries(entries));
      })();
    }, 400);
    const book = loadBook();
    const snap = snapshotBook(book, {});
    setDeskSnap({
      equity: snap.equity,
      exposurePct: snap.exposurePct,
      dayPnl: snap.dayPnl,
      positions: book.positions.length,
    });
    void (async () => {
      const res = await fetchLocal("/api/ipo");
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        data?: { deals: IpoDeal[]; sources: Array<{ name: string; ok: boolean; error: string | null }> };
      };
      const nasdaq = json.data?.sources.find((item) => item.name.includes("Nasdaq"));
      if (nasdaq && !nasdaq.ok) {
        setIpoNote("纳斯达克日历这次没有连上。下面是其他公开来源里最近的新股，已定价的排在前面。");
      }
      if (!json.ok && !json.data?.deals.length) {
        setIpoNote("新股数据暂时不可用，稍后再看。");
        return;
      }
      const preview = (json.data?.deals || []).filter((item) => item.statusGroup !== "withdrawn").slice(0, 6);
      setIpos(preview);
    })();
    void (async () => {
      const res = await fetchLocal("/api/x-news");
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        data?: { stories: XStory[]; capturedAt: string; liveHeadlines?: LiveHeadline[] };
      };
      if (!json.ok || !json.data) {
        setNewsNote("财经快讯暂时不可用，稍后再看。");
        return;
      }
      setLiveNews((json.data.liveHeadlines || []).slice(0, 4));
      setStories(json.data.stories.slice(0, 3));
      setNewsNote(`X 采集于 ${formatBeijing(json.data.capturedAt)}`);
    })();
    const sync = () => setWatch(readWatchlist());
    sync();
    window.addEventListener(WATCH_EVENT, sync);
    return () => {
      window.clearTimeout(sparkTimer);
      window.removeEventListener(WATCH_EVENT, sync);
    };
  }, []);

  useEffect(() => {
    if (!watch.length) return;
    void (async () => {
      const res = await fetchLocal(`/api/quotes?symbols=${watch.slice(0, 12).join(",")}`);
      const json = (await res.json()) as { ok: boolean; data?: QuoteRow[] };
      if (json.ok && json.data) setWatchQuotes(json.data);
    })();
  }, [watch]);

  const equity = deskSnap.equity;
  const exposurePct = deskSnap.exposurePct;
  const dayPnl = deskSnap.dayPnl;

  return (
    <div className="space-y-3">
      <section className="panel p-4">
        <div className="text-[10px] tracking-[0.2em] text-sky-300">OVERVIEW</div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">美股实时交易台</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
          美股实时行情 · 模拟盘风控 · 新股发行 · 中文财经快讯
        </p>
      </section>

      {quoteError ? <StatusNotice title="行情暂时不可用" detail={quoteError} tone="error" /> : null}

      <section className="panel p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold"><TermTip term="自选" /></h2>
          <Link href="/market" className="text-xs text-sky-300">打开行情</Link>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {watchQuotes.map((item) => (
            <div key={item.symbol} className="rounded-md border border-white/[0.07] bg-[#111824] p-3">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/market?symbol=${item.symbol}`} className="min-w-0">
                  <div className="text-sm font-medium">{chineseLabel(item.symbol) || item.symbol}</div>
                  <div className="text-[11px] text-slate-500">{item.symbol}</div>
                </Link>
                <button type="button" className="text-amber-200" aria-label={`取消自选 ${item.symbol}`} onClick={() => setWatch(toggleWatch(item.symbol))}>★</button>
              </div>
              <div className="num mt-2 text-sm">{formatUsd(item.price)}</div>
              <div className={`num text-xs ${changeClass(item.changePercent)}`}>{formatPct(item.changePercent)}</div>
              <Link href={`/desk?symbol=${item.symbol}`} className="mt-2 inline-block text-xs text-emerald-200">去模拟买入</Link>
            </div>
          ))}
        </div>
        {!watchQuotes.length ? <p className="mt-2 text-xs text-slate-400">正在读取自选报价…</p> : null}
      </section>

      <section className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {quotes.slice(0, 8).map((item) => {
          const up = (item.changePercent ?? 0) >= 0;
          return (
            <Link key={item.symbol} href={`/market?symbol=${item.symbol}`} className="panel p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500">{chineseLabel(item.symbol) || item.symbol} · {item.symbol}</div>
                  <div className="num mt-1 text-lg font-semibold">{formatUsd(item.price)}</div>
                  <div className={`num text-sm ${changeClass(item.changePercent)}`}>{formatPct(item.changePercent)}</div>
                </div>
                <Sparkline points={sparks[item.symbol] || []} up={up} />
              </div>
            </Link>
          );
        })}
      </section>

      <section className="grid min-w-0 gap-3 lg:grid-cols-3">
        <div className="panel min-w-0 p-4">
          <h2 className="text-sm font-semibold">交易台状态</h2>
          <p className="mt-1 text-xs text-slate-500">10 万美元模拟盘 · 稳健风控</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Kpi label="模拟净值" value={formatUsd(equity)} />
            <Kpi label="总敞口" tip="总敞口" value={`${exposurePct.toFixed(0)}% / 50%`} />
            <Kpi label="单日盈亏" value={formatUsd(dayPnl)} klass={changeClass(dayPnl)} />
            <Kpi label="持仓" value={deskSnap.positions ? `${deskSnap.positions} 只` : "空仓"} />
          </div>
          <Link
            href="/desk"
            className="mt-3 inline-flex rounded-md bg-sky-400/10 px-3 py-1.5 text-sm text-sky-200"
          >
            进入模拟盘交易台
          </Link>
        </div>
        <div className="panel min-w-0 p-4">
          <h2 className="text-sm font-semibold">新股发行</h2>
          {ipoNote ? <p className="mt-2 text-xs text-amber-200">{ipoNote}</p> : null}
          <ul className="mt-3 space-y-2 text-sm">
            {ipos.map((item) => (
              <li key={item.id} className="flex min-w-0 items-start justify-between gap-3 border-b border-white/[0.07] pb-2">
                <span className="min-w-0 truncate">
                  {item.companyName}
                  <span className="ml-2 text-xs text-slate-500">{item.ticker || item.status}</span>
                </span>
                <span className="max-w-[42%] shrink-0 text-right text-[11px] leading-4 text-slate-500">{item.source.includes("Nasdaq") ? "纳斯达克" : item.source.includes("NYSE") ? "纽交所" : item.source.includes("424B4") ? "SEC 招股书" : "SEC"}</span>
              </li>
            ))}
          </ul>
          <Link href="/ipo" className="mt-3 inline-block text-sm text-sky-300">
            查看新股与公告
          </Link>
        </div>
        <div className="panel min-w-0 p-4">
          <h2 className="text-sm font-semibold">中文财经快讯</h2>
          <p className="mt-1 text-[11px] text-slate-500">自动更新，来源标在每条下面。</p>
          <ul className="mt-3 space-y-2">
            {liveNews.map((item) => (
              <li key={item.id} className="border-b border-white/[0.07] pb-2">
                <a href={item.url} target="_blank" rel="noreferrer" className="text-sm leading-5 hover:text-sky-200">
                  {item.titleZh || item.title}
                </a>
                <div className="mt-1 text-[11px] text-slate-500">
                  {item.source}
                  {item.translated ? " · 自动翻译" : ""}
                </div>
              </li>
            ))}
          </ul>
          {!liveNews.length ? <p className="mt-2 text-xs text-slate-400">中文财经暂时没有新标题。</p> : null}
          <h3 className="mt-4 text-xs font-medium text-slate-300">X 金融头条</h3>
          {newsNote ? <p className="mt-1 text-[11px] text-slate-500">{newsNote}</p> : null}
          <ul className="mt-2 space-y-2">
            {stories.map((item) => (
              <li key={item.id} className="border-b border-white/[0.07] pb-2">
                <a href={item.url} target="_blank" rel="noreferrer" className="text-sm leading-5 hover:text-sky-200">
                  {item.zh_title || item.title}
                </a>
              </li>
            ))}
          </ul>
          <Link href="/news" className="mt-3 inline-block text-sm text-sky-300">
            打开财经快讯
          </Link>
        </div>
      </section>
    </div>
  );
}

function Sparkline({ points, up }: { points: number[]; up: boolean }) {
  if (points.length < 2) {
    return <div className="h-10 w-[92px]" />;
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const width = 92;
  const height = 40;
  const path = points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = height - ((point - min) / span) * (height - 4) - 2;
      return `${index === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-10 w-[92px] shrink-0" aria-hidden="true">
      <path d={path} fill="none" stroke={up ? "#10B981" : "#EF4444"} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function Kpi({ label, value, klass, tip }: { label: string; value: string; klass?: string; tip?: string }) {
  return (
    <div className="rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2">
      <div className="text-[11px] text-slate-500">{tip ? <TermTip term={tip} /> : label}</div>
      <div className={`num mt-1 text-sm font-medium ${klass || ""}`}>{value}</div>
    </div>
  );
}
