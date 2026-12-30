"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusNotice } from "@/components/StatusNotice";
import { TermTip } from "@/components/TermTip";
import {
  changeClass,
  formatCompactUsd,
  formatEtAndBeijing,
  formatNumber,
  formatPct,
  formatUsd,
  formatVolume,
  marketStateLabel,
} from "@/lib/format";
import type { ChartPayload, QuoteRow, SearchHit, TimeframeKey } from "@/lib/types";
import { fetchLocal } from "@/lib/clientFetch";
import { readWatchlist, toggleWatch, WATCH_EVENT, writeWatchlist } from "@/lib/watchlist";
import { DEFAULT_WATCHLIST, isDailyInterval, TIMEFRAMES } from "@/lib/validate";

const PriceChart = dynamic(() => import("@/components/PriceChart").then((m) => m.PriceChart), {
  ssr: false,
  loading: () => <div className="flex h-[360px] items-center justify-center text-sm text-slate-400">正在加载图表…</div>,
});

type QuoteResponse = {
  ok: boolean;
  source: string;
  fetchedAt: string;
  warning?: string | null;
  error?: string;
  data?: QuoteRow[];
};

type ChartResponse = {
  ok: boolean;
  source: string;
  fetchedAt: string;
  error?: string;
  data?: ChartPayload;
};

export function MarketBoard() {
  const searchParams = useSearchParams();
  const requested = (searchParams.get("symbol") || "").toUpperCase();
  const [watchlist, setWatchlist] = useState<string[]>([...DEFAULT_WATCHLIST]);
  const [symbol, setSymbol] = useState(requested || "SPY");
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [quoteMeta, setQuoteMeta] = useState<{ source: string; fetchedAt: string; warning?: string | null } | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [chart, setChart] = useState<ChartPayload | null>(null);
  const [chartMeta, setChartMeta] = useState<{ source: string; fetchedAt: string } | null>(null);
  const [chartError, setChartError] = useState<string | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeKey>("1D");
  const [refreshSec, setRefreshSec] = useState<0 | 15 | 30>(15);
  const [showMa5, setShowMa5] = useState(true);
  const [showMa20, setShowMa20] = useState(true);
  const [showMa60, setShowMa60] = useState(false);
  const [showVolume, setShowVolume] = useState(true);
  const [mode, setMode] = useState<"candle" | "line">("candle");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sync = () => setWatchlist(readWatchlist());
    sync();
    if (requested) setSymbol(requested);
    window.addEventListener(WATCH_EVENT, sync);
    return () => window.removeEventListener(WATCH_EVENT, sync);
  }, [requested]);

  const loadQuotes = useCallback(async () => {
    const res = await fetchLocal(`/api/quotes?symbols=${watchlist.join(",")}`);
    const json = (await res.json()) as QuoteResponse;
    if (!json.ok || !json.data) {
      setQuoteError(json.error || "报价暂时不可用。");
      return;
    }
    setQuoteError(null);
    setQuotes(json.data);
    setQuoteMeta({ source: json.source, fetchedAt: json.fetchedAt, warning: json.warning });
  }, [watchlist]);

  const loadChart = useCallback(async () => {
    const res = await fetchLocal(`/api/chart?symbol=${symbol}&timeframe=${timeframe}`);
    const json = (await res.json()) as ChartResponse;
    if (!json.ok || !json.data) {
      setChartError(json.error || "图表暂时不可用。");
      setChart(null);
      return;
    }
    setChartError(null);
    setChart(json.data);
    setChartMeta({ source: json.source, fetchedAt: json.fetchedAt });
  }, [symbol, timeframe]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadQuotes(), loadChart()]);
    } finally {
      setLoading(false);
    }
  }, [loadChart, loadQuotes]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    if (!refreshSec) return;
    const timer = window.setInterval(() => {
      void refreshAll();
    }, refreshSec * 1000);
    return () => window.clearInterval(timer);
  }, [refreshAll, refreshSec]);

  useEffect(() => {
    if (query.trim().length < 1) {
      setHits([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const res = await fetchLocal(`/api/search?q=${encodeURIComponent(query.trim())}`);
      const json = (await res.json()) as { ok: boolean; data?: SearchHit[]; error?: string };
      if (!json.ok) {
        setSearchError(json.error || "搜索失败");
        setHits([]);
        return;
      }
      setSearchError(null);
      setHits(json.data || []);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const selected = useMemo(
    () => quotes.find((item) => item.symbol === symbol) || null,
    [quotes, symbol],
  );

  function addSymbol(next: string) {
    const ticker = next.trim().toUpperCase();
    if (!ticker) return;
    setWatchlist(writeWatchlist(watchlist.includes(ticker) ? watchlist : [ticker, ...watchlist]));
    setSymbol(ticker);
    setQuery("");
    setHits([]);
  }

  const rangePct =
    selected?.fiftyTwoWeekHigh && selected.fiftyTwoWeekLow && selected.price
      ? ((selected.price - selected.fiftyTwoWeekLow) /
          (selected.fiftyTwoWeekHigh - selected.fiftyTwoWeekLow)) *
        100
      : null;

  return (
    <div className="flex flex-col gap-4">
      <section className="panel p-3 md:p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-xl font-semibold md:text-2xl">美股实时走势与行情看板</h1>
            <p className="mt-1 hidden text-sm text-slate-400 md:block">
              数据源：Yahoo Finance · <TermTip term="自选" /> · <TermTip term="涨跌幅" />
            </p>
          </div>
          <div className="hidden flex-wrap items-center gap-2 text-sm md:flex">
            <label className="text-slate-400">自动刷新</label>
            <select
              className="rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1"
              value={refreshSec}
              onChange={(e) => setRefreshSec(Number(e.target.value) as 0 | 15 | 30)}
            >
              <option value={15}>15 秒</option>
              <option value={30}>30 秒</option>
              <option value={0}>手动</option>
            </select>
            <button
              type="button"
              className="rounded-md bg-sky-400/10 px-3 py-1 text-sky-200"
              onClick={() => void refreshAll()}
            >
              立即刷新
            </button>
          </div>
        </div>
        {quoteMeta ? (
          <p className="mt-3 hidden text-xs text-slate-500 md:block">
            数据源：Yahoo Finance · 更新时间 {formatEtAndBeijing(Math.floor(new Date(quoteMeta.fetchedAt).getTime() / 1000))}
            {loading ? " · 正在更新" : ""}
          </p>
        ) : null}
      </section>

      {quoteError ? <StatusNotice title="报价暂时不可用" detail={quoteError} tone="error" /> : null}
      {quoteMeta?.warning ? <StatusNotice title="报价接口有降级" detail={quoteMeta.warning} /> : null}

      <section className="panel order-3 hide-scrollbar overflow-x-auto p-3 md:order-none">
        <div className="flex min-w-max gap-2">
          {quotes.map((item) => (
            <button
              key={item.symbol}
              type="button"
              onClick={() => setSymbol(item.symbol)}
              className={`min-w-[132px] rounded-md border px-3 py-2 text-left ${
                symbol === item.symbol ? "border-sky-400/40 bg-sky-400/10" : "border-white/[0.07] bg-[#111824]"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{item.symbol}</span>
                <span>{marketStateLabel(item.marketState)}</span>
              </div>
              <div className="tabular text-lg font-semibold">{formatUsd(item.price)}</div>
              <div className={`tabular text-xs ${changeClass(item.changePercent)}`}>
                {formatPct(item.changePercent)}
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="order-2 grid gap-4 md:order-none lg:grid-cols-[280px_1fr]">
        <aside className="panel order-2 p-4 lg:order-1">
          <div className="mb-3 text-sm font-medium">自选与搜索</div>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索 NVDA 或 英伟达"
            className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm"
          />
          {searchError ? <p className="mt-2 text-xs text-rose-300">{searchError}</p> : null}
          {hits.length ? (
            <div className="mt-2 max-h-48 overflow-auto rounded-md border border-white/[0.07]">
              {hits.map((hit) => (
                <div key={`${hit.symbol}-${hit.exchange}`} className="border-b border-white/[0.05] px-3 py-2">
                  <button type="button" className="w-full text-left text-sm" onClick={() => addSymbol(hit.symbol)}>
                    <span className="font-medium">{hit.zhName || hit.symbol}</span>
                    <span className="ml-2 text-xs text-slate-400">{hit.symbol} · {hit.name}</span>
                  </button>
                  <div className="mt-1 flex gap-3 text-xs">
                    <button type="button" className="text-sky-300" onClick={() => addSymbol(hit.symbol)}>看走势</button>
                    <Link href={`/desk?symbol=${hit.symbol}`} className="text-emerald-200">去模拟买入</Link>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-4 space-y-1">
            {watchlist.map((item) => (
              <div key={item} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSymbol(item)}
                  className={`flex-1 rounded-md px-2 py-1.5 text-left text-sm ${
                    symbol === item ? "bg-sky-400/10 text-sky-200" : "hover:bg-white/[0.04]"
                  }`}
                >
                  {item}
                </button>
                <Link href={`/desk?symbol=${item}`} className="text-xs text-emerald-200">买入</Link>
                <button
                  type="button"
                  className="text-xs text-slate-500"
                  onClick={() => setWatchlist(toggleWatch(item))}
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="order-1 space-y-4 lg:order-2">
          <div className="panel p-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="text-sm text-slate-400">{selected?.exchange || chart?.exchange || "美股"}</div>
                <h2 className="text-2xl font-semibold">
                  {symbol} <span className="text-base font-normal text-slate-400">{selected?.name || chart?.name}</span>
                </h2>
                <div className="mt-1 flex flex-wrap items-end gap-3">
                  <div className="tabular text-3xl font-semibold">{formatUsd(selected?.price ?? chart?.regularMarketPrice)}</div>
                  <div className={`tabular text-lg ${changeClass(selected?.changePercent)}`}>
                    {formatUsd(selected?.change)} {formatPct(selected?.changePercent)}
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  行情时间 {formatEtAndBeijing(selected?.regularMarketTime ?? chart?.regularMarketTime)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-md bg-white/[0.04] px-3 py-1.5 text-sm text-amber-100"
                    onClick={() => setWatchlist(toggleWatch(symbol))}
                  >
                    {watchlist.includes(symbol) ? "★ 已在自选" : "☆ 加入自选"}
                  </button>
                  <Link
                    href={`/desk?symbol=${encodeURIComponent(symbol)}`}
                    className="inline-flex rounded-md bg-[#10B981]/15 px-3 py-1.5 text-sm text-emerald-100"
                  >
                    去模拟买入
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(TIMEFRAMES) as TimeframeKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTimeframe(key)}
                    className={`rounded-md px-2.5 py-1 text-xs ${
                      timeframe === key ? "bg-sky-400/10 text-sky-200" : "bg-white/[0.03] text-slate-400"
                    }`}
                  >
                    {TIMEFRAMES[key].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <PillToggle active={mode === "candle"} onClick={() => setMode("candle")}>
                K线
              </PillToggle>
              <PillToggle active={mode === "line"} onClick={() => setMode("line")}>
                走势
              </PillToggle>
              <PillToggle active={showMa5} onClick={() => setShowMa5((value) => !value)}>
                <TermTip term="均线" /> MA5
              </PillToggle>
              <PillToggle active={showMa20} onClick={() => setShowMa20((value) => !value)}>
                MA20
              </PillToggle>
              <PillToggle active={showMa60} onClick={() => setShowMa60((value) => !value)}>
                MA60
              </PillToggle>
              <PillToggle active={showVolume} onClick={() => setShowVolume((value) => !value)}>
                <TermTip term="成交量" />
              </PillToggle>
            </div>

            {chart?.bars.length ? (
              <div className="num mt-3 flex flex-wrap gap-3 text-[11px] text-slate-400">
                <span>开 {formatUsd(sessionOhlcv(chart, selected).open)}</span>
                <span>高 {formatUsd(sessionOhlcv(chart, selected).high)}</span>
                <span>低 {formatUsd(sessionOhlcv(chart, selected).low)}</span>
                <span>收 {formatUsd(sessionOhlcv(chart, selected).close)}</span>
                <span>量 {formatVolume(sessionOhlcv(chart, selected).volume)}</span>
              </div>
            ) : null}

            {chartError ? <div className="mt-3"><StatusNotice title="图表暂时不可用" detail={chartError} tone="error" /></div> : null}
            <div className="mt-3 overflow-hidden rounded-md border border-white/[0.07]">
              {chart ? (
                <PriceChart
                  bars={chart.bars}
                  interval={chart.interval}
                  showMa5={showMa5}
                  showMa20={showMa20}
                  showMa60={showMa60}
                  showVolume={showVolume}
                  mode={mode}
                />
              ) : (
                <div className="flex h-[360px] items-center justify-center text-sm text-slate-400">
                  {chartError ? "没有可展示的真实图表数据。" : "正在读取真实走势…"}
                </div>
              )}
            </div>
            {chartMeta ? (
              <p className="mt-2 text-xs text-slate-500">
                数据源：Yahoo Finance · {formatEtAndBeijing(Math.floor(new Date(chartMeta.fetchedAt).getTime() / 1000))}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="开盘" value={formatUsd(selected?.open)} />
            <Stat label="昨收" value={formatUsd(selected?.previousClose)} />
            <Stat
              label="当日区间"
              value={`${formatUsd(selected?.dayLow)} ~ ${formatUsd(selected?.dayHigh)}`}
            />
            <Stat label={<TermTip term="成交量" />} value={formatVolume(selected?.volume)} />
            <Stat label={<TermTip term="市值" />} value={formatCompactUsd(selected?.marketCap)} />
            <Stat
              label={<TermTip term="市盈率" />}
              value={selected?.trailingPE ? formatNumber(selected.trailingPE) : "—"}
            />
            <Stat
              label={<TermTip term="52周区间" />}
              value={`${formatUsd(selected?.fiftyTwoWeekLow)} ~ ${formatUsd(selected?.fiftyTwoWeekHigh)}`}
            />
            <Stat
              label="买卖报价"
              value={
                selected?.bid || selected?.ask
                  ? `${formatUsd(selected?.bid)} / ${formatUsd(selected?.ask)}`
                  : "暂未提供"
              }
            />
          </div>

          {rangePct !== null ? (
            <div className="panel p-4">
              <div className="mb-2 text-sm text-slate-400">当前价在过去一年高低点之间的位置</div>
              <div className="h-2 rounded-full bg-white/10">
                <div
                  className="h-2 rounded-full bg-sky-400"
                  style={{ width: `${Math.max(0, Math.min(100, rangePct))}%` }}
                />
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function sessionOhlcv(chart: ChartPayload, selected?: QuoteRow | null) {
  const bars = chart.bars;
  const last = bars[bars.length - 1];
  if (isDailyInterval(chart.interval)) {
    return {
      open: last.open,
      high: last.high,
      low: last.low,
      close: last.close,
      volume: last.volume,
    };
  }
  return {
    open: selected?.open ?? bars[0].open,
    high: selected?.dayHigh ?? chart.dayHigh ?? Math.max(...bars.map((bar) => bar.high)),
    low: selected?.dayLow ?? chart.dayLow ?? Math.min(...bars.map((bar) => bar.low)),
    close: selected?.price ?? chart.regularMarketPrice ?? last.close,
    volume: selected?.volume ?? chart.volume ?? bars.reduce((sum, bar) => sum + bar.volume, 0),
  };
}

function PillToggle({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-md px-2.5 py-1 ${
        active ? "bg-sky-400/10 text-sky-200" : "bg-white/[0.03] text-slate-500"
      }`}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }: { label: React.ReactNode; value: string }) {
  return (
    <div className="panel p-3">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="tabular mt-1 text-sm font-medium">{value}</div>
    </div>
  );
}
