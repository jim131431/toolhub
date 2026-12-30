"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StatusNotice } from "@/components/StatusNotice";
import { TermTip } from "@/components/TermTip";
import { buildPipelines, eventTime, stageLabel } from "@/lib/desk";
import { fetchLocal } from "@/lib/clientFetch";
import { changeClass, formatBeijing, formatPct, formatUsd, marketStateLabel } from "@/lib/format";
import { drawShareCard, shareSnippet, type ShareCardInput } from "@/lib/shareCard";
import {
  assessOrder,
  availableCash,
  BOOK_KEY,
  cancelPending,
  commitOrder,
  freshBook,
  loadBook,
  maxSafeBuyShares,
  positionOf,
  processQuotes,
  reservedSellShares,
  saveBook,
  setProtection,
  sharesFromUsd,
  snapshotBook,
  type Fill,
  type OrderDraft,
  type PaperBook,
  type Side,
} from "@/lib/paper";
import type { LedgerEvent, QuoteRow, SearchHit } from "@/lib/types";

const GUIDE_KEY = "us-stock-desk-guide-dismissed";
const MODE_KEY = "us-stock-desk-trade-mode";
const STARTERS = ["NVDA", "AAPL", "SPY", "QQQ", "TSLA"];

const EquityCurve = dynamic(() => import("@/components/EquityCurve").then((mod) => mod.EquityCurve), {
  ssr: false,
  loading: () => <div className="flex h-full items-center text-sm text-slate-500">正在加载资金曲线…</div>,
});

type Mode = "easy" | "pro";
type Panel = "order" | "positions" | "curve" | "log";
type LogFilter = "all" | "fill" | "order" | "risk";

export function DeskBoard() {
  const searchParams = useSearchParams();
  const requested = (searchParams.get("symbol") || "").toUpperCase();
  const [book, setBook] = useState<PaperBook | null>(null);
  const [quotes, setQuotes] = useState<Record<string, QuoteRow>>({});
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("easy");
  const [panel, setPanel] = useState<Panel>("order");
  const [guide, setGuide] = useState(true);
  const [symbol, setSymbol] = useState(requested || "NVDA");
  const [side, setSide] = useState<Side>("buy");
  const [orderType, setOrderType] = useState<"market" | "limit">("market");
  const [slippage, setSlippage] = useState<0 | 0.05>(0);
  const [sizeMode, setSizeMode] = useState<"usd" | "shares">("usd");
  const [usd, setUsd] = useState("5000");
  const [sharesText, setSharesText] = useState("");
  const [limitText, setLimitText] = useState("");
  const [protect, setProtect] = useState(true);
  const [slMode, setSlMode] = useState<"pct" | "price">("pct");
  const [tpMode, setTpMode] = useState<"pct" | "price">("pct");
  const [slText, setSlText] = useState("5");
  const [tpText, setTpText] = useState("10");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [intervalSec, setIntervalSec] = useState<15 | 30>(15);
  const [paused, setPaused] = useState(false);
  const [left, setLeft] = useState(15);
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const [logFilter, setLogFilter] = useState<LogFilter>("all");
  const [resetAsk, setResetAsk] = useState(false);
  const [editSymbol, setEditSymbol] = useState<string | null>(null);
  const [editSl, setEditSl] = useState("");
  const [editTp, setEditTp] = useState("");
  const [seedLedger, setSeedLedger] = useState<LedgerEvent[]>([]);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [wide, setWide] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [shareText, setShareText] = useState<string | null>(null);
  const bookRef = useRef<PaperBook | null>(null);
  const quotesRef = useRef<Record<string, QuoteRow>>({});
  const shareCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const stored = loadBook();
    setBook(stored);
    bookRef.current = stored;
    const savedMode = window.localStorage.getItem(MODE_KEY);
    if (savedMode === "pro" || savedMode === "easy") setMode(savedMode);
    setGuide(window.localStorage.getItem(GUIDE_KEY) !== "1");
    void (async () => {
      const res = await fetchLocal("/api/desk");
      const json = (await res.json()) as { ok: boolean; data?: { ledger: LedgerEvent[] } };
      if (json.ok && json.data) setSeedLedger(json.data.ledger || []);
    })();
  }, []);

  useEffect(() => {
    if (requested) setSymbol(requested);
  }, [requested]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setWide(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!book) return;
    bookRef.current = book;
    saveBook(book);
  }, [book]);

  const prices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [key, row] of Object.entries(quotes)) {
      if (row.price) map[key] = row.price;
    }
    return map;
  }, [quotes]);

  const refreshQuotes = useCallback(async () => {
    const current = bookRef.current;
    if (!current) return;
    const symbols = new Set<string>([symbol, ...STARTERS]);
    current.positions.forEach((item) => symbols.add(item.symbol));
    current.pending.forEach((item) => symbols.add(item.symbol));
    setLoadingQuote(true);
    const res = await fetchLocal(`/api/quotes?symbols=${[...symbols].join(",")}`);
    const json = (await res.json()) as { ok: boolean; data?: QuoteRow[]; error?: string };
    setLoadingQuote(false);
    if (!json.ok || !json.data) {
      setQuoteError(json.error || "报价暂时取不到。");
      return;
    }
    setQuoteError(null);
    const map: Record<string, QuoteRow> = {};
    const nextPrices: Record<string, number> = {};
    const flashes: Record<string, "up" | "down"> = {};
    for (const row of json.data) {
      map[row.symbol] = row;
      if (row.price) nextPrices[row.symbol] = row.price;
      const prev = quotesRef.current[row.symbol]?.price;
      if (prev && row.price && row.price !== prev) flashes[row.symbol] = row.price > prev ? "up" : "down";
    }
    quotesRef.current = map;
    setQuotes(map);
    if (Object.keys(flashes).length) {
      setFlash(flashes);
      window.setTimeout(() => setFlash({}), 700);
    }
    setBook((prev) => (prev ? processQuotes(prev, nextPrices) : prev));
    setLeft(intervalSec);
  }, [intervalSec, symbol]);

  useEffect(() => {
    void refreshQuotes();
    // initial load only; interval handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol]);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setLeft((value) => {
        if (value <= 1) {
          void refreshQuotes();
          return intervalSec;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paused, intervalSec, refreshQuotes]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 1) {
      setHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void (async () => {
        const res = await fetchLocal(`/api/search?q=${encodeURIComponent(q)}`);
        const json = (await res.json()) as { ok: boolean; data?: SearchHit[] };
        setHits(json.ok && json.data ? json.data.slice(0, 6) : []);
      })();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const quote = quotes[symbol];
  const snap = book ? snapshotBook(book, prices) : null;
  const shareInput = book && snap ? cardInput(book, snap) : null;

  useEffect(() => {
    if (!shareOpen || !shareInput || !shareCanvasRef.current) return;
    drawShareCard(shareCanvasRef.current, shareInput);
  }, [shareOpen, shareInput]);
  const position = book ? positionOf(book, symbol) : undefined;
  const orderPrice = mode === "pro" && orderType === "limit" && Number(limitText) > 0 ? Number(limitText) : quote?.price ?? null;

  const protection = useMemo(() => {
    const price = orderPrice;
    if (!price) return { stop: null as number | null, take: null as number | null };
    if (mode === "easy") {
      if (!protect || side !== "buy") return { stop: null, take: null };
      return { stop: price * 0.95, take: price * 1.1 };
    }
    const stop = slText.trim()
      ? slMode === "pct"
        ? price * (1 - Number(slText) / 100)
        : Number(slText)
      : null;
    const take = tpText.trim()
      ? tpMode === "pct"
        ? price * (1 + Number(tpText) / 100)
        : Number(tpText)
      : null;
    return {
      stop: stop != null && Number.isFinite(stop) ? stop : null,
      take: take != null && Number.isFinite(take) ? take : null,
    };
  }, [mode, orderPrice, protect, side, slMode, slText, tpMode, tpText]);

  const draftShares = useMemo(() => {
    const price = orderPrice;
    if (!book || !price) return 0;
    if (mode === "easy") {
      if (side === "sell") return position ? position.shares - reservedSellShares(book, symbol) : 0;
      return sharesFromUsd(Number(usd) || 0, price, availableCash(book));
    }
    if (sizeMode === "shares") return Number(sharesText) || 0;
    return sharesFromUsd(Number(usd) || 0, price, availableCash(book));
  }, [book, mode, orderPrice, position, sharesText, side, sizeMode, symbol, usd]);

  const draft: OrderDraft = {
    symbol,
    side,
    orderType: mode === "easy" ? "market" : orderType,
    shares: draftShares,
    limitPrice: Number(limitText) || null,
    stopLoss: side === "buy" ? protection.stop : null,
    takeProfit: side === "buy" ? protection.take : null,
    slippagePct: mode === "easy" ? 0 : slippage,
  };

  const assessment = book ? assessOrder(book, draft, quote?.price ?? null, prices) : null;

  function rememberMode(next: Mode) {
    setMode(next);
    window.localStorage.setItem(MODE_KEY, next);
  }

  function dismissGuide() {
    setGuide(false);
    window.localStorage.setItem(GUIDE_KEY, "1");
  }

  function submit(custom?: Partial<OrderDraft>) {
    if (!book) return;
    const nextDraft = { ...draft, ...custom };
    const result = commitOrder(book, nextDraft, quotes[nextDraft.symbol]?.price ?? quote?.price ?? null, prices);
    const settled = result.ok && nextDraft.orderType === "limit" ? processQuotes(result.book, prices) : result.book;
    const placed = result.ok && nextDraft.orderType === "limit" ? result.book.pending[0] : undefined;
    const stillPending = placed ? settled.pending.some((item) => item.id === placed.id) : false;
    const filledNow = Boolean(placed && !stillPending && settled.fills.some((item) => item.reason === "limit_fill" && item.symbol === placed.symbol));
    setBook(settled);
    setNotice(filledNow ? `${placed?.symbol} 限价已经碰到现价，模拟盘已成交。` : placed && !stillPending ? settled.audit[0]?.message || result.message : result.message);
    if (result.ok) setPanel("positions");
  }

  function adjustSafe() {
    if (!book || !quote?.price) return;
    const price = orderPrice ?? quote.price;
    const safe = maxSafeBuyShares(book, price, protection.stop, prices);
    let dollars = Math.floor(safe * price);
    let shares = safe;
    for (let i = 0; i < 6 && dollars > 0; i += 1) {
      shares = sharesFromUsd(dollars, price, availableCash(book));
      const trial = assessOrder(
        book,
        { ...draft, side: "buy", shares, stopLoss: protection.stop, takeProfit: protection.take },
        quote.price,
        prices,
      );
      if (!trial.blocked) break;
      dollars = Math.floor(dollars * 0.99);
    }
    setSide("buy");
    setSizeMode("usd");
    setUsd(String(Math.max(0, dollars)));
    setSharesText(String(shares));
    setNotice(dollars > 0 ? `已改成现在最多能安全买入的 $${dollars.toLocaleString("en-US")}。再点一次绿色按钮即可。` : "现在没有能安全开仓的金额。");
  }

  function starter(nextSymbol: string, dollars: number) {
    setSymbol(nextSymbol);
    setSide("buy");
    setUsd(String(dollars));
    setOrderType("market");
    setProtect(true);
    setPanel("order");
    const price = quotes[nextSymbol]?.price;
    if (!book || !price) {
      setNotice(`已选好 ${nextSymbol} 的 $${dollars.toLocaleString("en-US")}，等报价回来后再点模拟买入。`);
      return;
    }
    const shares = sharesFromUsd(dollars, price, availableCash(book));
    const result = commitOrder(
      book,
      {
        symbol: nextSymbol,
        side: "buy",
        orderType: "market",
        shares,
        stopLoss: price * 0.95,
        takeProfit: price * 1.1,
        slippagePct: 0,
      },
      price,
      prices,
    );
    setBook(result.book);
    setNotice(result.ok ? `已用模拟资金买入约 ${shares} 股 ${nextSymbol}。` : result.message);
    if (result.ok) setPanel("positions");
  }

  function closeSymbol(nextSymbol: string) {
    if (!book) return;
    const held = positionOf(book, nextSymbol);
    const price = quotes[nextSymbol]?.price;
    if (!held || !price) {
      setNotice("还没有这只股票的最新价格，暂时不能平仓。");
      return;
    }
    const result = commitOrder(
      book,
      { symbol: nextSymbol, side: "sell", orderType: "market", shares: held.shares, slippagePct: mode === "pro" ? slippage : 0 },
      price,
      prices,
    );
    setBook(result.book);
    setNotice(result.message);
  }

  function saveStops(nextSymbol: string) {
    if (!book) return;
    const result = setProtection(
      book,
      nextSymbol,
      editSl.trim() ? Number(editSl) : null,
      editTp.trim() ? Number(editTp) : null,
    );
    setBook(result.book);
    setNotice(result.message);
    if (result.ok) setEditSymbol(null);
  }

  function resetBook() {
    const next = freshBook();
    setBook(next);
    window.localStorage.setItem(BOOK_KEY, JSON.stringify(next));
    setResetAsk(false);
    setNotice("模拟账户已回到 $100,000。");
  }

  if (!book || !snap || !assessment) {
    return <div className="panel p-6 text-sm text-slate-400">正在打开模拟交易台…</div>;
  }

  const previewDollars = mode === "easy" || sizeMode === "usd" ? Number(usd) || 0 : 0;
  const preview = buildPreview(symbol, side, assessment.shares, assessment.notional, quote?.price ?? null, mode === "easy" || orderType === "market", previewDollars);
  const pipelines = buildPipelines(seedLedger);

  return (
    <div className="space-y-2">
      <section className="panel px-3 py-2">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-xl font-semibold md:text-2xl">模拟交易台</h1>
            <p className="mt-1 text-sm text-slate-400">用 $100,000 虚拟资金练习买卖。不会花真钱，也不会下到券商。</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="num text-slate-500">{paused ? "报价已暂停" : `${left}s 后刷新`}</span>
            <button type="button" className="rounded-md bg-white/[0.04] px-2.5 py-1.5" onClick={() => void refreshQuotes()}>
              {loadingQuote ? "刷新中" : "立即刷新"}
            </button>
            <button type="button" className="rounded-md bg-white/[0.04] px-2.5 py-1.5" onClick={() => setPaused((value) => !value)}>
              {paused ? "继续" : "暂停"}
            </button>
            <select
              className="rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1.5"
              value={intervalSec}
              onChange={(event) => {
                const next = Number(event.target.value) as 15 | 30;
                setIntervalSec(next);
                setLeft(next);
              }}
            >
              <option value={15}>15 秒</option>
              <option value={30}>30 秒</option>
            </select>
            <button
              type="button"
              className="rounded-md bg-sky-400/15 px-2.5 py-1.5 text-sky-100"
              onClick={() => {
                setShareNote(null);
                setShareText(null);
                setShareOpen(true);
              }}
            >
              生成战绩分享图
            </button>
            <button type="button" className="rounded-md px-2.5 py-1.5 text-slate-400" onClick={() => setResetAsk(true)}>
              重置模拟账户 ($100,000)
            </button>
          </div>
        </div>
        {resetAsk ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-2 text-sm">
            <span>清空持仓、挂单和记录，回到 $100,000？</span>
            <button type="button" className="rounded-md bg-[#F59E0B]/20 px-2 py-1" onClick={resetBook}>确定重置</button>
            <button type="button" className="px-2 py-1 text-slate-300" onClick={() => setResetAsk(false)}>取消</button>
          </div>
        ) : null}
      </section>

      {shareOpen && shareInput ? (
        <section className="panel p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium">模拟盘战绩分享图</div>
              <p className="mt-1 text-sm text-slate-400">图片在本机生成，可直接下载或复制分享文案。</p>
            </div>
            <button type="button" className="text-sm text-slate-500" onClick={() => { setShareOpen(false); setShareText(null); }}>关闭</button>
          </div>
          <canvas ref={shareCanvasRef} className="mt-3 h-auto w-full max-w-md rounded-lg border border-white/[0.07]" />
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md bg-sky-400/15 px-3 py-2 text-sm text-sky-100"
              onClick={() => {
                const canvas = shareCanvasRef.current;
                if (!canvas) return;
                canvas.toBlob((blob) => {
                  if (!blob) return;
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "stock-desk-paper-card.png";
                  link.click();
                  URL.revokeObjectURL(url);
                  setShareNote("分享图已开始下载。");
                }, "image/png");
              }}
            >
              下载分享图
            </button>
            <button
              type="button"
              className="rounded-md bg-white/[0.04] px-3 py-2 text-sm"
              onClick={() => {
                const text = shareSnippet(shareInput);
                setShareText(text);
                void navigator.clipboard.writeText(text).then(
                  () => setShareNote("分享文案已复制。"),
                  () => setShareNote("浏览器没有开放剪贴板，文案已显示在下方，可手动复制。"),
                );
              }}
            >
              复制分享文案
            </button>
          </div>
          {shareNote ? <p className="mt-2 text-sm text-emerald-200">{shareNote}</p> : null}
          {shareText ? <p className="mt-2 break-all text-sm text-slate-300">{shareText}</p> : null}
        </section>
      ) : null}

      {guide ? (
        <section className="panel flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-sm font-medium">小白 3 步上手</div>
            <p className="mt-1 text-sm text-slate-400">① 选一只股票 → ② 选模拟金额，点买入 → ③ 在下方看实时涨跌，随时一键卖掉。</p>
          </div>
          <button type="button" className="text-sm text-slate-500" onClick={dismissGuide}>知道了</button>
        </section>
      ) : null}

      {book.positions.length === 0 ? (
        <section className="panel p-3 md:hidden">
          <p className="text-sm text-slate-300">还没有持仓。点一下就能看到虚拟买入和实时涨跌，卖掉也只要再点一次。</p>
          <div className="mt-2 flex flex-col gap-2">
            <button type="button" className="rounded-md bg-[#10B981]/15 px-3 py-2 text-sm text-emerald-100" onClick={() => starter("NVDA", 5000)}>新手试一单：模拟买入 $5,000 NVDA</button>
            <button type="button" className="rounded-md bg-white/[0.04] px-3 py-2 text-sm" onClick={() => starter("SPY", 5000)}>模拟买入 $5,000 SPY</button>
          </div>
        </section>
      ) : null}

      {quoteError ? <StatusNotice title="报价暂时不可用" detail={quoteError} /> : null}
      {notice ? <StatusNotice title={notice} tone="info" /> : null}

      <section className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">
        <Kpi label="总资产" tip="总资产" value={formatUsd(snap.equity)} flash={flash[symbol]} />
        <Kpi label="可用现金" value={formatUsd(snap.available)} />
        <Kpi label="持仓市值" value={formatUsd(snap.marketValue)} />
        <Kpi label="浮动盈亏" tip="浮动盈亏" value={`${formatUsd(snap.unrealized)} ${formatPct(snap.unrealizedPct)}`} klass={changeClass(snap.unrealized)} />
        <Kpi label="已实现盈亏" tip="已实现盈亏" value={formatUsd(snap.realized)} klass={changeClass(snap.realized)} />
        <div className="panel px-3 py-2">
          <div className="text-[11px] text-slate-500"><TermTip term="总敞口" align="end" /></div>
          <div className="num mt-1 text-sm font-medium">{snap.exposurePct.toFixed(1)}% / {book.risk.maxExposurePct}%</div>
          <div className="mt-2 h-1.5 rounded-full bg-white/10">
            <div
              className={`h-1.5 rounded-full ${snap.exposurePct >= 40 ? "bg-[#F59E0B]" : "bg-[#38BDF8]"}`}
              style={{ width: `${Math.max(0, Math.min(100, (snap.exposurePct / book.risk.maxExposurePct) * 100))}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-4 gap-2 md:hidden">
        {(
          [
            ["order", "下单"],
            ["positions", "持仓"],
            ["curve", "曲线"],
            ["log", "记录"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPanel(id)}
            className={`rounded-md px-2 py-2 text-xs ${panel === id ? "bg-sky-400/10 text-sky-200" : "bg-white/[0.03] text-slate-400"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,440px)_1fr]">
        <section className={`panel p-4 ${panel === "order" ? "" : "hidden md:block"}`}>
          <div className="mb-2 flex rounded-md bg-white/[0.03] p-1 text-sm">
            <button type="button" className={`flex-1 rounded-md py-1.5 ${mode === "easy" ? "bg-sky-400/15 text-sky-100" : "text-slate-400"}`} onClick={() => rememberMode("easy")}>新手模式</button>
            <button type="button" className={`flex-1 rounded-md py-1.5 ${mode === "pro" ? "bg-sky-400/15 text-sky-100" : "text-slate-400"}`} onClick={() => rememberMode("pro")}>专业模式</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`rounded-md py-2 text-sm ${side === "buy" ? "bg-[#10B981]/15 text-emerald-200" : "bg-white/[0.03] text-slate-400"}`} onClick={() => setSide("buy")}>买入</button>
            <button type="button" className={`rounded-md py-2 text-sm ${side === "sell" ? "bg-[#EF4444]/15 text-red-200" : "bg-white/[0.03] text-slate-400"}`} onClick={() => setSide("sell")}>卖出</button>
          </div>

          <div className="mt-4 text-xs text-slate-500">① 选股票</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {STARTERS.map((item) => (
              <button key={item} type="button" className={`rounded-md px-2.5 py-1 text-sm ${symbol === item ? "bg-sky-400/15 text-sky-100" : "bg-white/[0.04] text-slate-300"}`} onClick={() => { setSymbol(item); setQuery(""); setHits([]); }}>
                {item}
              </button>
            ))}
          </div>
          <div className={`mt-2 flex items-center gap-2 rounded-md border border-white/[0.07] bg-[#111824] px-3 py-1.5 ${flash[symbol] === "up" ? "tick-up" : flash[symbol] === "down" ? "tick-down" : ""}`}>
            <input
              value={query || symbol}
              onChange={(event) => {
                const value = event.target.value.toUpperCase();
                setQuery(value);
                setSymbol(value.replace(/[^A-Z.]/g, "").slice(0, 8) || symbol);
              }}
              placeholder="输入 NVDA 或 英伟达"
              className="w-24 bg-transparent text-sm outline-none"
            />
            <span className="num text-base font-semibold">{formatUsd(quote?.price)}</span>
            <span className={`num text-xs ${changeClass(quote?.changePercent)}`}>{formatPct(quote?.changePercent)}</span>
            <span className="ml-auto text-[11px] text-slate-500">{marketStateLabel(quote?.marketState)}</span>
          </div>
          {hits.length ? (
            <div className="mt-2 overflow-hidden rounded-md border border-white/[0.07]">
              {hits.map((hit) => (
                <button key={hit.symbol} type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-white/[0.04]" onClick={() => { setSymbol(hit.symbol); setQuery(""); setHits([]); }}>
                  {hit.symbol} <span className="text-xs text-slate-500">{hit.name}</span>
                </button>
              ))}
            </div>
          ) : null}

          {mode === "easy" ? (
            <div className="mt-3">
              <div className="text-xs text-slate-500">② 选买多少钱</div>
              {side === "buy" ? (
                <>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {[1000, 5000, 10000].map((amount) => (
                      <button key={amount} type="button" className={`rounded-md py-2 text-xs ${Number(usd) === amount ? "bg-sky-400/15 text-sky-100" : "bg-white/[0.04]"}`} onClick={() => setUsd(String(amount))}>
                        ${amount.toLocaleString("en-US")}
                      </button>
                    ))}
                    <button type="button" className="rounded-md bg-white/[0.04] py-2 text-xs" onClick={() => setUsd(String(Math.floor(snap.available * 0.1)))}>10%</button>
                  </div>
                  <input value={usd} onChange={(event) => setUsd(event.target.value.replace(/[^\d.]/g, ""))} className="mt-2 w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm" placeholder="输入美元金额" />
                  <div className="mt-2 flex items-center gap-2">
                    <button type="button" className={`flex-1 rounded-md px-3 py-2 text-left text-sm ${protect ? "bg-sky-400/15 text-sky-100" : "bg-white/[0.04] text-slate-400"}`} onClick={() => setProtect((value) => !value)}>
                      {protect ? "保护开：跌5%止损，涨10%止盈" : "保护关"}
                    </button>
                    <TermTip term="止损" iconOnly />
                    <TermTip term="止盈" iconOnly />
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-400">{position ? `将卖出全部 ${position.shares} 股 ${symbol}。` : `你还没有 ${symbol}。可以先买一点。`}</p>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button type="button" className={pill(orderType === "market")} onClick={() => setOrderType("market")}>市价单</button>
                <TermTip term="市价单" iconOnly />
                <button type="button" className={pill(orderType === "limit")} onClick={() => setOrderType("limit")}>限价单</button>
                <TermTip term="限价单" iconOnly />
                <button type="button" className={pill(slippage === 0)} onClick={() => setSlippage(0)}>滑点 0%</button>
                <button type="button" className={pill(slippage === 0.05)} onClick={() => setSlippage(0.05)}>滑点 0.05%</button>
                <TermTip term="滑点" iconOnly />
              </div>
              <div className="flex gap-2 text-xs">
                <button type="button" className={pill(sizeMode === "usd")} onClick={() => setSizeMode("usd")}>金额</button>
                <button type="button" className={pill(sizeMode === "shares")} onClick={() => setSizeMode("shares")}>股数</button>
              </div>
              {sizeMode === "usd" ? (
                <input value={usd} onChange={(event) => setUsd(event.target.value.replace(/[^\d.]/g, ""))} className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm" placeholder="美元金额" />
              ) : (
                <input value={sharesText} onChange={(event) => setSharesText(event.target.value.replace(/[^\d.]/g, ""))} className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm" placeholder="股数" />
              )}
              <div className="flex flex-wrap gap-2 text-xs">
                {[0.1, 0.25, 0.5].map((ratio) => (
                  <button key={ratio} type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={() => {
                    const base = side === "sell" && position ? position.shares * ratio : snap.available * ratio;
                    if (side === "sell" && position) setSharesText(String(roundShares(base)));
                    else setUsd(String(Math.floor(base)));
                    setSizeMode(side === "sell" ? "shares" : "usd");
                  }}>{Math.round(ratio * 100)}%</button>
                ))}
                <button type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={adjustSafe}>风控上限</button>
              </div>
              {orderType === "limit" ? (
                <>
                  <input value={limitText} onChange={(event) => setLimitText(event.target.value.replace(/[^\d.]/g, ""))} className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-3 py-2 text-sm" placeholder="限价，买入请填低于现价" />
                  <p className="text-xs text-slate-500">金额按限价换算股数。低于现价会挂着等；下次刷新时现价碰到限价就自动成交。</p>
                </>
              ) : null}
              {side === "buy" ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="text-xs text-slate-400">
                    <span className="mb-1 flex items-center justify-between"><TermTip term="止损" /><button type="button" onClick={() => setSlMode(slMode === "pct" ? "price" : "pct")}>{slMode === "pct" ? "按 %" : "按价格"}</button></span>
                    <input value={slText} onChange={(event) => setSlText(event.target.value.replace(/[^\d.]/g, ""))} className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1.5 text-sm text-slate-200" />
                  </label>
                  <label className="text-xs text-slate-400">
                    <span className="mb-1 flex items-center justify-between"><TermTip term="止盈" /><button type="button" onClick={() => setTpMode(tpMode === "pct" ? "price" : "pct")}>{tpMode === "pct" ? "按 %" : "按价格"}</button></span>
                    <input value={tpText} onChange={(event) => setTpText(event.target.value.replace(/[^\d.]/g, ""))} className="w-full rounded-md border border-white/[0.07] bg-[#111824] px-2 py-1.5 text-sm text-slate-200" />
                  </label>
                </div>
              ) : null}
              <div className="grid gap-1">
                {assessment.checks.map((item) => (
                  <div key={item.id} className={`rounded-md px-2 py-1 text-xs ${item.status === "block" ? "bg-[#EF4444]/10 text-red-200" : item.status === "warn" ? "bg-[#F59E0B]/10 text-amber-100" : "bg-white/[0.03] text-slate-400"}`}>
                    {item.label} · {item.detail}
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === "easy" ? <div className="mb-1 mt-3 text-xs text-slate-500">③ {side === "buy" ? "点「模拟买入」" : "点「模拟卖出」"}</div> : null}
          {assessment.blocked ? <p className="text-sm leading-6 text-amber-100">{assessment.message}</p> : null}
          <p className={`${assessment.blocked ? "mt-2" : ""} text-sm leading-6 text-slate-200`}>{preview}</p>
          <button
            type="button"
            disabled={assessment.blocked}
            onClick={() => submit()}
            className={`mt-2 h-11 w-full rounded-md text-base font-medium ${assessment.blocked ? "bg-white/[0.04] text-slate-500" : side === "buy" ? "bg-[#10B981]/20 text-emerald-100" : "bg-[#EF4444]/20 text-red-100"}`}
          >
            {side === "buy" ? "模拟买入" : "模拟卖出"}
          </button>
          {assessment.blocked && side === "buy" ? (
            <button type="button" className="mt-2 w-full rounded-md bg-[#F59E0B]/15 py-2 text-sm text-amber-100" onClick={adjustSafe}>
              一键调整为最大安全金额
            </button>
          ) : null}
          {mode === "pro" ? (
            <p className="mt-2 text-xs text-slate-500">
              预计成交 {formatUsd(assessment.notional)} · {side === "buy" ? "买完现金约" : "卖完现金约"}{" "}
              {formatUsd(Math.max(0, side === "buy" ? snap.available - Math.max(assessment.notional, 0) : snap.available + Math.max(assessment.notional, 0)))}
            </p>
          ) : null}
        </section>

        <div className="space-y-3">
          <section className={`panel p-4 ${panel === "positions" ? "" : "hidden md:block"}`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium">实时持仓</h2>
              <span className="text-xs text-slate-500">{book.positions.length} 只</span>
            </div>
            {book.positions.length === 0 ? (
              <div className="rounded-md border border-white/[0.07] bg-[#111824] p-4">
                <p className="text-sm text-slate-300">还没有持仓。点下面任一按钮，马上看到虚拟买入和实时涨跌，之后可以一键卖掉。</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button type="button" className="rounded-md bg-[#10B981]/15 px-3 py-2 text-sm text-emerald-100" onClick={() => starter("NVDA", 5000)}>新手试一单：模拟买入 $5,000 NVDA</button>
                  <button type="button" className="rounded-md bg-white/[0.04] px-3 py-2 text-sm" onClick={() => starter("SPY", 5000)}>模拟买入 $5,000 SPY</button>
                </div>
              </div>
            ) : (
              <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="text-[11px] text-slate-500">
                    <tr>
                      <th className="pb-2 font-normal">代码</th>
                      <th className="pb-2 font-normal">股数</th>
                      <th className="pb-2 font-normal">成本</th>
                      <th className="pb-2 font-normal">现价</th>
                      <th className="pb-2 font-normal">市值</th>
                      <th className="pb-2 font-normal">浮动盈亏</th>
                      <th className="pb-2 font-normal">占比</th>
                      <th className="pb-2 font-normal">止损 / 止盈</th>
                      <th className="pb-2 font-normal" />
                    </tr>
                  </thead>
                  <tbody>
                    {book.positions.map((item) => {
                      const live = prices[item.symbol] ?? item.avgCost;
                      const value = item.shares * live;
                      const pnl = (live - item.avgCost) * item.shares;
                      const pnlPct = item.avgCost > 0 ? ((live - item.avgCost) / item.avgCost) * 100 : 0;
                      const weight = snap.equity > 0 ? (value / snap.equity) * 100 : 0;
                      return (
                        <tr key={item.symbol} className="border-t border-white/[0.06]">
                          <td className="py-2 font-medium">{item.symbol}</td>
                          <td className="num py-2">{item.shares}</td>
                          <td className="num py-2">{formatUsd(item.avgCost)}</td>
                          <td className={`num py-2 ${flash[item.symbol] === "up" ? "tick-up" : flash[item.symbol] === "down" ? "tick-down" : ""}`}>{formatUsd(live)}</td>
                          <td className="num py-2">{formatUsd(value)}</td>
                          <td className={`num py-2 ${changeClass(pnl)}`}>{formatUsd(pnl)} {formatPct(pnlPct)}</td>
                          <td className="num py-2">{weight.toFixed(1)}%</td>
                          <td className="num py-2 text-xs text-slate-400">{item.stopLoss ? formatUsd(item.stopLoss) : "无"} / {item.takeProfit ? formatUsd(item.takeProfit) : "无"}</td>
                          <td className="py-2">
                            <div className="flex justify-end gap-1 text-xs">
                              <button type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={() => { setSymbol(item.symbol); setSide("buy"); setPanel("order"); }}>加仓</button>
                              <button type="button" className="rounded-md bg-[#EF4444]/15 px-2 py-1 text-red-100" onClick={() => closeSymbol(item.symbol)}>卖掉</button>
                              <button type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={() => { setEditSymbol(item.symbol); setEditSl(item.stopLoss ? String(roundShares(item.stopLoss)) : ""); setEditTp(item.takeProfit ? String(roundShares(item.takeProfit)) : ""); }}>改止盈止损</button>
                            </div>
                            {editSymbol === item.symbol ? (
                              <div className="mt-2 grid grid-cols-[1fr_1fr_auto] gap-2">
                                <input value={editSl} onChange={(event) => setEditSl(event.target.value)} placeholder="止损价" className="rounded-md border border-white/[0.07] bg-[#0c1118] px-2 py-1 text-sm" />
                                <input value={editTp} onChange={(event) => setEditTp(event.target.value)} placeholder="止盈价" className="rounded-md border border-white/[0.07] bg-[#0c1118] px-2 py-1 text-sm" />
                                <button type="button" className="rounded-md bg-sky-400/15 px-2 py-1 text-sm text-sky-100" onClick={() => saveStops(item.symbol)}>保存</button>
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-2 md:hidden">
                {book.positions.map((item) => {
                  const live = prices[item.symbol] ?? item.avgCost;
                  const value = item.shares * live;
                  const pnl = (live - item.avgCost) * item.shares;
                  const pnlPct = item.avgCost > 0 ? ((live - item.avgCost) / item.avgCost) * 100 : 0;
                  const weight = snap.equity > 0 ? (value / snap.equity) * 100 : 0;
                  return (
                    <article key={item.symbol} className="rounded-md border border-white/[0.07] bg-[#111824] p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-medium">{item.symbol}</div>
                          <div className="num text-xs text-slate-500">{item.shares} 股 · 成本 {formatUsd(item.avgCost)}</div>
                        </div>
                        <div className="text-right">
                          <div className={`num text-sm ${flash[item.symbol] === "up" ? "tick-up" : flash[item.symbol] === "down" ? "tick-down" : ""}`}>{formatUsd(live)}</div>
                          <div className={`num text-xs ${changeClass(pnl)}`}>{formatUsd(pnl)} {formatPct(pnlPct)}</div>
                        </div>
                      </div>
                      <div className="num mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500">
                        <span>市值 {formatUsd(value)}</span>
                        <span>占比 {weight.toFixed(1)}%</span>
                        <span>止损 {item.stopLoss ? formatUsd(item.stopLoss) : "无"}</span>
                        <span>止盈 {item.takeProfit ? formatUsd(item.takeProfit) : "无"}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        <button type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={() => { setSymbol(item.symbol); setSide("buy"); setPanel("order"); }}>加仓</button>
                        <button type="button" className="rounded-md bg-[#EF4444]/15 px-2 py-1 text-red-100" onClick={() => closeSymbol(item.symbol)}>卖掉</button>
                        <button type="button" className="rounded-md bg-white/[0.04] px-2 py-1" onClick={() => { setEditSymbol(item.symbol); setEditSl(item.stopLoss ? String(roundShares(item.stopLoss)) : ""); setEditTp(item.takeProfit ? String(roundShares(item.takeProfit)) : ""); }}>改止盈止损</button>
                      </div>
                      {editSymbol === item.symbol ? (
                        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                          <input value={editSl} onChange={(event) => setEditSl(event.target.value)} placeholder="止损价" className="rounded-md border border-white/[0.07] bg-[#0c1118] px-2 py-1 text-sm" />
                          <input value={editTp} onChange={(event) => setEditTp(event.target.value)} placeholder="止盈价" className="rounded-md border border-white/[0.07] bg-[#0c1118] px-2 py-1 text-sm" />
                          <button type="button" className="rounded-md bg-sky-400/15 px-2 py-1 text-sm text-sky-100" onClick={() => saveStops(item.symbol)}>保存</button>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
              </>
            )}

            <h3 className="mb-2 mt-4 text-sm font-medium">挂单中</h3>
            {book.pending.length === 0 ? <p className="text-xs text-slate-500">没有等待成交的限价单。</p> : (
              <div className="space-y-2">
                {book.pending.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 rounded-md border border-white/[0.07] px-3 py-2 text-sm">
                    <span>{item.side === "buy" ? "买入" : "卖出"} {item.symbol} {item.shares} 股 @ {formatUsd(item.limitPrice)}</span>
                    <button type="button" className="text-xs text-slate-400" onClick={() => setBook(cancelPending(book, item.id))}>取消</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={`panel p-4 ${panel === "curve" ? "" : "hidden md:block"}`}>
            <h2 className="mb-3 text-sm font-medium">资金曲线</h2>
            <div className="h-56">
              {wide || panel === "curve" ? (
                <EquityCurve
                  points={book.equityCurve.map((point) => ({ time: formatBeijing(point.time).replace(" 北京时间", ""), equity: point.equity }))}
                  domain={equityDomain(book.equityCurve.map((point) => point.equity))}
                />
              ) : null}
            </div>
          </section>
        </div>
      </div>

      <section className={`panel p-4 ${panel === "log" ? "" : "hidden md:block"}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-medium">成交流水与审计日志</h2>
          <div className="flex flex-wrap gap-1 text-xs">
            {(
              [
                ["all", "全部"],
                ["fill", "模拟成交"],
                ["order", "挂单记录"],
                ["risk", "AI 风控日志"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" className={pill(logFilter === id)} onClick={() => setLogFilter(id)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="max-h-80 space-y-2 overflow-auto hide-scrollbar">
          {(logFilter === "all" || logFilter === "fill") && book.fills.map((item) => (
            <div key={item.id} className="rounded-md border border-white/[0.07] px-3 py-2 text-sm">
              <div className="num text-[11px] text-slate-500">{formatBeijing(item.time)}</div>
              <div>{fillTitle(item)} {item.symbol} {item.shares} 股 · {orderTypeLabel(item.orderType)} · {formatUsd(item.price)}{item.realizedPnl != null ? ` · 实现 ${formatUsd(item.realizedPnl)}` : ""}</div>
            </div>
          ))}
          {(logFilter === "all" || logFilter === "order" || logFilter === "risk") && book.audit
            .filter((item) => (logFilter === "all" ? item.kind !== "fill" : item.kind === logFilter))
            .map((item) => (
              <div key={item.id} className="rounded-md border border-white/[0.07] px-3 py-2 text-sm">
                <div className="num text-[11px] text-slate-500">{formatBeijing(item.time)}</div>
                <div>{item.message}</div>
              </div>
            ))}
          {logFilter === "risk" && pipelines.map((card) => (
            <div key={card.asset} className="rounded-md border border-white/[0.07] px-3 py-2 text-sm">
              <div className="font-medium">{card.asset}</div>
              <p className="mt-1 text-slate-400">{card.plain}</p>
              <p className="num mt-1 text-[11px] text-slate-500">{formatBeijing(eventTime(card.events[card.events.length - 1]))} · {stageLabel(card.events[card.events.length - 1]?.stage)}</p>
            </div>
          ))}
          {book.fills.length === 0 && book.audit.length <= 1 && logFilter !== "risk" ? (
            <p className="text-sm text-slate-500">还没有成交。先按上面的三步下一笔模拟单。</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function buildPreview(symbol: string, side: Side, shares: number, notional: number, price: number | null, market: boolean, requestedUsd = 0): string {
  if (!price) return "正在读取最新价格。价格出来后，这里会用一句大白话告诉你将发生什么。";
  if (!(shares > 0)) return side === "sell" ? `你现在没有 ${symbol}，不能卖出。先模拟买入一点。` : "先选一个金额，比如 $5,000。";
  if (side === "buy") {
    const qty = shares.toLocaleString("en-US", { maximumFractionDigits: 1 });
    const shown = requestedUsd > 0 && Math.abs(notional - requestedUsd) < 1 ? requestedUsd : notional;
    return `你将用模拟资金花 ${formatUsd(shown)} ${market ? "按当前价" : "按限价"}买入约 ${qty} 股 ${symbol}（纯虚拟资金，不花一分真钱）。`;
  }
  return `你将按当前价模拟卖出 ${shares} 股 ${symbol}，卖出所得仍留在这个虚拟账户里。`;
}

function Kpi({ label, value, klass, tip, flash }: { label: string; value: string; klass?: string; tip?: string; flash?: "up" | "down" }) {
  return (
    <div className={`panel px-3 py-2 ${flash === "up" ? "tick-up" : flash === "down" ? "tick-down" : ""}`}>
      <div className="text-[11px] text-slate-500">{tip ? <TermTip term={tip} /> : label}</div>
      <div className={`num mt-1 text-sm font-medium ${klass || ""}`}>{value}</div>
    </div>
  );
}

function fillTitle(item: Fill): string {
  if (item.reason === "stop_loss") return "触发止损";
  if (item.reason === "take_profit") return "触发止盈";
  if (item.reason === "limit_fill") return item.side === "buy" ? "限价买入成交" : "限价卖出成交";
  return item.side === "buy" ? "模拟买入" : "模拟卖出";
}

function orderTypeLabel(type: Fill["orderType"]): string {
  if (type === "market") return "市价";
  if (type === "limit") return "限价";
  if (type === "stop") return "止损";
  return "止盈";
}

function equityDomain(values: number[]): [number, number] {
  const min = Math.min(...values, 100000);
  const max = Math.max(...values, 100000);
  const pad = Math.max(500, (max - min) * 0.35);
  return [Math.floor(min - pad), Math.ceil(max + pad)];
}

function cardInput(book: PaperBook, snap: { equity: number; realized: number; unrealized: number }): ShareCardInput {
  const closed = book.fills.filter((fill) => fill.side === "sell" && fill.realizedPnl != null);
  return {
    equity: snap.equity,
    startingEquity: book.startingEquity,
    realized: snap.realized,
    unrealized: snap.unrealized,
    openPositions: book.positions.length,
    closedTrades: closed.length,
    wins: closed.filter((fill) => (fill.realizedPnl ?? 0) > 0).length,
    starter: book.fills.length === 0 && book.positions.length === 0,
  };
}

function pill(active: boolean): string {
  return `rounded-md px-2.5 py-1 ${active ? "bg-sky-400/15 text-sky-100" : "bg-white/[0.04] text-slate-400"}`;
}

function roundShares(value: number): number {
  return Math.round(value * 10000) / 10000;
}
