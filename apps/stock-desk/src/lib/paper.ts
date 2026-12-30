export const BOOK_KEY = "us-stock-desk-paper-book";

export type Side = "buy" | "sell";
export type FillReason = "manual" | "limit_fill" | "stop_loss" | "take_profit";

export type PaperPosition = {
  symbol: string;
  shares: number;
  avgCost: number;
  stopLoss: number | null;
  takeProfit: number | null;
  openedAt: string;
};

export type PendingOrder = {
  id: string;
  symbol: string;
  side: Side;
  shares: number;
  limitPrice: number;
  stopLoss: number | null;
  takeProfit: number | null;
  createdAt: string;
};

export type Fill = {
  id: string;
  time: string;
  symbol: string;
  side: Side;
  orderType: "market" | "limit" | "stop" | "take_profit";
  price: number;
  shares: number;
  notional: number;
  realizedPnl: number | null;
  reason: FillReason;
  slippagePct: number;
};

export type AuditEntry = {
  id: string;
  time: string;
  kind: "fill" | "order" | "risk" | "system";
  symbol?: string;
  message: string;
};

export type EquityPoint = { time: string; equity: number };

export type PaperBook = {
  version: 2;
  cash: number;
  startingEquity: number;
  realizedPnl: number;
  dayKey: string;
  dayStartEquity: number;
  positions: PaperPosition[];
  pending: PendingOrder[];
  fills: Fill[];
  audit: AuditEntry[];
  equityCurve: EquityPoint[];
  risk: {
    maxRiskPerTradePct: number;
    dailyLossLimitPct: number;
    maxExposurePct: number;
    leverageAllowed: boolean;
  };
};

export type OrderDraft = {
  symbol: string;
  side: Side;
  orderType: "market" | "limit";
  shares: number;
  limitPrice?: number | null;
  stopLoss?: number | null;
  takeProfit?: number | null;
  slippagePct: number;
};

export type RiskCheck = {
  id: string;
  label: string;
  status: "pass" | "warn" | "block";
  detail: string;
};

export type OrderAssessment = {
  checks: RiskCheck[];
  blocked: boolean;
  shares: number;
  fillPrice: number;
  notional: number;
  message: string;
  maxShares: number;
};

const START = 100_000;

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function beijingDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function now(): string {
  return new Date().toISOString();
}

export function freshBook(time = now()): PaperBook {
  const book: PaperBook = {
    version: 2,
    cash: START,
    startingEquity: START,
    realizedPnl: 0,
    dayKey: beijingDay(new Date(time)),
    dayStartEquity: START,
    positions: [],
    pending: [],
    fills: [],
    audit: [],
    equityCurve: [],
    risk: {
      maxRiskPerTradePct: 2,
      dailyLossLimitPct: 5,
      maxExposurePct: 50,
      leverageAllowed: false,
    },
  };
  return pushAudit(pushCurve(book, time), {
    kind: "system",
    message: "模拟账户已就绪，可用资金 $100,000。买卖都使用虚拟资金。",
    time,
  });
}

export function loadBook(): PaperBook {
  if (typeof window === "undefined") return freshBook();
  try {
    const raw = window.localStorage.getItem(BOOK_KEY);
    if (!raw) return freshBook();
    const parsed = JSON.parse(raw) as PaperBook;
    if (!parsed || parsed.version !== 2 || typeof parsed.cash !== "number") return freshBook();
    return parsed;
  } catch {
    return freshBook();
  }
}

export function saveBook(book: PaperBook) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(BOOK_KEY, JSON.stringify(book));
}

function pushAudit(book: PaperBook, entry: Omit<AuditEntry, "id" | "time"> & { time?: string }): PaperBook {
  const next: AuditEntry = {
    id: uid("log"),
    time: entry.time || now(),
    kind: entry.kind,
    symbol: entry.symbol,
    message: entry.message,
  };
  return { ...book, audit: [next, ...book.audit].slice(0, 200) };
}

function pushCurve(book: PaperBook, time = now(), prices: Record<string, number> = {}): PaperBook {
  const equity = markEquity(book, prices);
  const point = { time, equity: round(equity) };
  const last = book.equityCurve[book.equityCurve.length - 1];
  if (last && last.equity === point.equity && Date.parse(time) - Date.parse(last.time) < 20_000) {
    return book;
  }
  return { ...book, equityCurve: [...book.equityCurve, point].slice(-240) };
}

export function positionOf(book: PaperBook, symbol: string): PaperPosition | undefined {
  return book.positions.find((item) => item.symbol === symbol);
}

export function reservedBuyCash(book: PaperBook): number {
  return book.pending
    .filter((item) => item.side === "buy")
    .reduce((sum, item) => sum + item.shares * item.limitPrice, 0);
}

export function reservedSellShares(book: PaperBook, symbol: string): number {
  return book.pending
    .filter((item) => item.side === "sell" && item.symbol === symbol)
    .reduce((sum, item) => sum + item.shares, 0);
}

export function availableCash(book: PaperBook): number {
  return Math.max(0, book.cash - reservedBuyCash(book));
}

export function markEquity(book: PaperBook, prices: Record<string, number>): number {
  const market = book.positions.reduce((sum, item) => {
    const price = prices[item.symbol] ?? item.avgCost;
    return sum + item.shares * price;
  }, 0);
  return book.cash + market;
}

export function exposureValue(book: PaperBook, prices: Record<string, number>): number {
  const market = book.positions.reduce((sum, item) => sum + item.shares * (prices[item.symbol] ?? item.avgCost), 0);
  return market + reservedBuyCash(book);
}

export type BookSnapshot = {
  equity: number;
  cash: number;
  available: number;
  marketValue: number;
  unrealized: number;
  unrealizedPct: number;
  realized: number;
  exposure: number;
  exposurePct: number;
  dayPnl: number;
};

export function snapshotBook(book: PaperBook, prices: Record<string, number>): BookSnapshot {
  const marketValue = book.positions.reduce((sum, item) => sum + item.shares * (prices[item.symbol] ?? item.avgCost), 0);
  const cost = book.positions.reduce((sum, item) => sum + item.shares * item.avgCost, 0);
  const unrealized = book.positions.reduce((sum, item) => {
    const price = prices[item.symbol] ?? item.avgCost;
    return sum + (price - item.avgCost) * item.shares;
  }, 0);
  const equity = book.cash + marketValue;
  const exposure = marketValue + reservedBuyCash(book);
  return {
    equity,
    cash: book.cash,
    available: availableCash(book),
    marketValue,
    unrealized,
    unrealizedPct: cost > 0 ? (unrealized / cost) * 100 : 0,
    realized: book.realizedPnl,
    exposure,
    exposurePct: equity > 0 ? (exposure / equity) * 100 : 0,
    dayPnl: equity - book.dayStartEquity,
  };
}

function rollDay(book: PaperBook, prices: Record<string, number>, time = now()): PaperBook {
  const key = beijingDay(new Date(time));
  if (book.dayKey === key) return book;
  return {
    ...book,
    dayKey: key,
    dayStartEquity: round(markEquity(book, prices)),
  };
}

function fillPriceFor(draft: OrderDraft, quote: number): number {
  if (draft.orderType === "limit") return draft.limitPrice || quote;
  const slip = Math.max(0, draft.slippagePct) / 100;
  return draft.side === "buy" ? quote * (1 + slip) : quote * (1 - slip);
}

export function maxSafeBuyShares(
  book: PaperBook,
  price: number,
  stopLoss: number | null,
  prices: Record<string, number>,
): number {
  if (!(price > 0)) return 0;
  const snap = snapshotBook(book, prices);
  const dayLimit = book.dayStartEquity * (book.risk.dailyLossLimitPct / 100);
  if (snap.dayPnl <= -dayLimit) return 0;
  let cap = availableCash(book) / price;
  const room = snap.equity * (book.risk.maxExposurePct / 100) - exposureValue(book, prices);
  cap = Math.min(cap, Math.max(0, room) / price);
  if (stopLoss != null && price > stopLoss) {
    const riskRoom = snap.equity * (book.risk.maxRiskPerTradePct / 100);
    cap = Math.min(cap, riskRoom / (price - stopLoss));
  }
  const shares = Math.floor(Math.max(0, cap) * 10000) / 10000;
  return shares;
}

export function assessOrder(
  book: PaperBook,
  draft: OrderDraft,
  quote: number | null,
  prices: Record<string, number>,
): OrderAssessment {
  const symbol = draft.symbol.trim().toUpperCase();
  const checks: RiskCheck[] = [];
  const price = quote && quote > 0 ? fillPriceFor({ ...draft, symbol }, quote) : 0;
  const shares = round(Math.max(0, draft.shares || 0), 4);
  const notional = round(shares * price);
  const position = positionOf(book, symbol);
  const snap = snapshotBook(book, prices);
  const maxShares = draft.side === "buy" && price > 0 ? maxSafeBuyShares(book, price, draft.stopLoss ?? null, prices) : position ? round(position.shares - reservedSellShares(book, symbol), 4) : 0;

  if (!symbol) {
    checks.push({ id: "symbol", label: "股票", status: "block", detail: "先选一只股票。" });
  }
  if (!quote || !(quote > 0)) {
    checks.push({ id: "quote", label: "报价", status: "block", detail: "还没有拿到最新价格，先等报价回来。" });
  }
  if (!(shares > 0)) {
    checks.push({ id: "size", label: "数量", status: "block", detail: "请填写要买或卖的金额或股数。" });
  }
  if (draft.orderType === "limit" && !(draft.limitPrice && draft.limitPrice > 0)) {
    checks.push({ id: "limit", label: "限价", status: "block", detail: "限价单需要填写一个大于 0 的价格。" });
  }

  if (draft.side === "buy" && price > 0 && shares > 0) {
    const cost = shares * price;
    const cash = availableCash(book);
    checks.push(
      cost <= cash + 0.01
        ? { id: "cash", label: "现金", status: "pass", detail: `买完后还剩大约 $${round(cash - cost).toLocaleString("en-US")}。` }
        : {
            id: "cash",
            label: "现金",
            status: "block",
            detail: `这笔要花 $${round(cost).toLocaleString("en-US")}，可用现金只有 $${round(cash).toLocaleString("en-US")}，不能借钱。`,
          },
    );
    const nextExposure = exposureValue(book, prices) + cost;
    const cap = snap.equity * (book.risk.maxExposurePct / 100);
    const ratio = cap > 0 ? nextExposure / cap : 1;
    checks.push(
      nextExposure <= cap + 0.01
        ? {
            id: "exposure",
            label: "总敞口",
            status: ratio >= 0.8 ? "warn" : "pass",
            detail: `买完后持仓大约占账户 ${round((nextExposure / Math.max(snap.equity, 1)) * 100, 1)}%，上限是 ${book.risk.maxExposurePct}%。`,
          }
        : {
            id: "exposure",
            label: "总敞口",
            status: "block",
            detail: `买完后持仓会占到 ${round((nextExposure / Math.max(snap.equity, 1)) * 100, 1)}%，超过 ${book.risk.maxExposurePct}% 上限。`,
          },
    );
    if (draft.stopLoss != null && draft.stopLoss > 0) {
      if (draft.stopLoss >= price) {
        checks.push({ id: "sl", label: "止损", status: "block", detail: "买入的止损价要低于成交价。" });
      } else {
        const risk = (price - draft.stopLoss) * shares;
        const maxRisk = snap.equity * (book.risk.maxRiskPerTradePct / 100);
        checks.push(
          risk <= maxRisk + 0.01
            ? { id: "sl", label: "单笔风险", status: "pass", detail: `跌到止损大约亏 $${round(risk).toLocaleString("en-US")}，没有超过 ${book.risk.maxRiskPerTradePct}%。` }
            : {
                id: "sl",
                label: "单笔风险",
                status: "block",
                detail: `跌到止损大约亏 $${round(risk).toLocaleString("en-US")}，超过账户允许的 ${book.risk.maxRiskPerTradePct}%（$${round(maxRisk).toLocaleString("en-US")}）。`,
              },
        );
      }
    } else {
      checks.push({ id: "sl", label: "止损", status: "warn", detail: "这单没有设止损。想自动保护，可以打开 -5% 止损。" });
    }
    const dayLimit = book.dayStartEquity * (book.risk.dailyLossLimitPct / 100);
    checks.push(
      snap.dayPnl > -dayLimit
        ? {
            id: "day",
            label: "单日亏损",
            status: snap.dayPnl <= -dayLimit * 0.8 ? "warn" : "pass",
            detail: `今天盈亏 $${round(snap.dayPnl).toLocaleString("en-US")}，单日上限是亏 $${round(dayLimit).toLocaleString("en-US")}。`,
          }
        : { id: "day", label: "单日亏损", status: "block", detail: "今天的亏损已经到 5% 上限，先不要再开新仓。" },
    );
  }

  if (draft.side === "sell") {
    const free = position ? round(position.shares - reservedSellShares(book, symbol), 4) : 0;
    checks.push(
      position && shares <= free + 0.00001
        ? { id: "hold", label: "持仓", status: "pass", detail: `可以卖出，手里还有 ${free} 股。` }
        : { id: "hold", label: "持仓", status: "block", detail: position ? `最多还能卖 ${free} 股。` : `你现在没有 ${symbol}，不能卖出。` },
    );
  }

  const blocked = checks.some((item) => item.status === "block");
  const message = blocked
    ? checks.find((item) => item.status === "block")?.detail || "这单现在不能提交。"
    : draft.orderType === "limit"
      ? `限价单会先挂着，等最新价碰到 $${round(price)} 再自动成交。`
      : draft.side === "buy"
        ? `将按 $${round(price)} 模拟买入 ${shares} 股。`
        : `将按 $${round(price)} 模拟卖出 ${shares} 股。`;

  return { checks, blocked, shares, fillPrice: price, notional, message, maxShares };
}

function addFill(book: PaperBook, fill: Omit<Fill, "id" | "time">, time: string): PaperBook {
  const row: Fill = { ...fill, id: uid("fill"), time };
  return {
    ...book,
    fills: [row, ...book.fills].slice(0, 200),
  };
}

function applyBuy(
  book: PaperBook,
  symbol: string,
  shares: number,
  price: number,
  stopLoss: number | null,
  takeProfit: number | null,
  meta: { orderType: Fill["orderType"]; reason: FillReason; slippagePct: number; time: string },
): PaperBook {
  const cost = round(shares * price);
  const existing = positionOf(book, symbol);
  const positions = existing
    ? book.positions.map((item) =>
        item.symbol === symbol
          ? {
              ...item,
              avgCost: round((item.avgCost * item.shares + price * shares) / (item.shares + shares), 4),
              shares: round(item.shares + shares, 4),
              stopLoss: stopLoss ?? item.stopLoss,
              takeProfit: takeProfit ?? item.takeProfit,
            }
          : item,
      )
    : [
        ...book.positions,
        {
          symbol,
          shares: round(shares, 4),
          avgCost: round(price, 4),
          stopLoss,
          takeProfit,
          openedAt: meta.time,
        },
      ];
  let next: PaperBook = { ...book, cash: round(book.cash - cost), positions };
  next = addFill(next, {
    symbol,
    side: "buy",
    orderType: meta.orderType,
    price: round(price, 4),
    shares: round(shares, 4),
    notional: cost,
    realizedPnl: null,
    reason: meta.reason,
    slippagePct: meta.slippagePct,
  }, meta.time);
  return pushAudit(next, {
    kind: "fill",
    symbol,
    time: meta.time,
    message: `模拟买入 ${symbol} ${round(shares, 4)} 股，成交价 $${round(price)}，金额 $${cost.toLocaleString("en-US")}。`,
  });
}

function applySell(
  book: PaperBook,
  symbol: string,
  shares: number,
  price: number,
  meta: { orderType: Fill["orderType"]; reason: FillReason; slippagePct: number; time: string },
): PaperBook {
  const position = positionOf(book, symbol);
  if (!position || shares <= 0) return book;
  const qty = round(Math.min(shares, position.shares), 4);
  const proceeds = round(qty * price);
  const realized = round((price - position.avgCost) * qty);
  const left = round(position.shares - qty, 4);
  const positions = left > 0 ? book.positions.map((item) => (item.symbol === symbol ? { ...item, shares: left } : item)) : book.positions.filter((item) => item.symbol !== symbol);
  let next: PaperBook = {
    ...book,
    cash: round(book.cash + proceeds),
    realizedPnl: round(book.realizedPnl + realized),
    positions,
  };
  const why =
    meta.reason === "stop_loss" ? "触发止损" : meta.reason === "take_profit" ? "触发止盈" : meta.reason === "limit_fill" ? "限价成交" : "手动卖出";
  next = addFill(next, {
    symbol,
    side: "sell",
    orderType: meta.orderType,
    price: round(price, 4),
    shares: qty,
    notional: proceeds,
    realizedPnl: realized,
    reason: meta.reason,
    slippagePct: meta.slippagePct,
  }, meta.time);
  return pushAudit(next, {
    kind: "fill",
    symbol,
    time: meta.time,
    message: `${why} ${symbol} ${qty} 股，成交价 $${round(price)}，实现盈亏 $${realized.toLocaleString("en-US")}。`,
  });
}

export function commitOrder(
  book: PaperBook,
  draft: OrderDraft,
  quote: number | null,
  prices: Record<string, number>,
  time = now(),
): { book: PaperBook; ok: boolean; message: string } {
  const assessment = assessOrder(book, draft, quote, prices);
  const symbol = draft.symbol.trim().toUpperCase();
  if (assessment.blocked || !quote) {
    return {
      ok: false,
      message: assessment.message,
      book: pushAudit(book, { kind: "risk", symbol, time, message: assessment.message }),
    };
  }
  if (draft.orderType === "limit") {
    const order: PendingOrder = {
      id: uid("ord"),
      symbol,
      side: draft.side,
      shares: assessment.shares,
      limitPrice: round(draft.limitPrice || quote, 4),
      stopLoss: draft.stopLoss ?? null,
      takeProfit: draft.takeProfit ?? null,
      createdAt: time,
    };
    const next = pushAudit(
      { ...book, pending: [order, ...book.pending] },
      {
        kind: "order",
        symbol,
        time,
        message: `挂出${draft.side === "buy" ? "买入" : "卖出"}限价单 ${symbol} ${assessment.shares} 股，限价 $${round(order.limitPrice)}。`,
      },
    );
    return { ok: true, message: `限价单已挂上，等价格碰到 $${round(order.limitPrice)} 会自动成交。`, book: next };
  }
  const filled =
    draft.side === "buy"
      ? applyBuy(book, symbol, assessment.shares, assessment.fillPrice, draft.stopLoss ?? null, draft.takeProfit ?? null, {
          orderType: "market",
          reason: "manual",
          slippagePct: draft.slippagePct,
          time,
        })
      : applySell(book, symbol, assessment.shares, assessment.fillPrice, {
          orderType: "market",
          reason: "manual",
          slippagePct: draft.slippagePct,
          time,
        });
  return {
    ok: true,
    message: draft.side === "buy" ? `已模拟买入 ${symbol}。` : `已模拟卖出 ${symbol}。`,
    book: pushCurve(filled, time, prices),
  };
}

export function cancelPending(book: PaperBook, id: string, time = now()): PaperBook {
  const order = book.pending.find((item) => item.id === id);
  if (!order) return book;
  return pushAudit(
    { ...book, pending: book.pending.filter((item) => item.id !== id) },
    { kind: "order", symbol: order.symbol, time, message: `已取消 ${order.symbol} ${order.side === "buy" ? "买入" : "卖出"}限价单。` },
  );
}

export function setProtection(
  book: PaperBook,
  symbol: string,
  stopLoss: number | null,
  takeProfit: number | null,
  time = now(),
): { book: PaperBook; ok: boolean; message: string } {
  const position = positionOf(book, symbol);
  if (!position) return { book, ok: false, message: "没有这只持仓。" };
  if (stopLoss != null && takeProfit != null && stopLoss >= takeProfit) {
    return { book, ok: false, message: "止损价要低于止盈价。" };
  }
  return {
    ok: true,
    message: "止损和止盈已更新。",
    book: pushAudit(
      {
        ...book,
        positions: book.positions.map((item) => (item.symbol === symbol ? { ...item, stopLoss, takeProfit } : item)),
      },
      { kind: "order", symbol, time, message: `更新 ${symbol} 止损 ${stopLoss ?? "无"} / 止盈 ${takeProfit ?? "无"}。` },
    ),
  };
}

export function processQuotes(book: PaperBook, prices: Record<string, number>, time = now()): PaperBook {
  let next = rollDay(book, prices, time);
  let changed = next.dayKey !== book.dayKey;

  for (const position of [...next.positions]) {
    const price = prices[position.symbol];
    if (!(price > 0)) continue;
    if (position.stopLoss != null && price <= position.stopLoss) {
      next = applySell(next, position.symbol, position.shares, price, {
        orderType: "stop",
        reason: "stop_loss",
        slippagePct: 0,
        time,
      });
      changed = true;
      continue;
    }
    if (position.takeProfit != null && price >= position.takeProfit) {
      next = applySell(next, position.symbol, position.shares, price, {
        orderType: "take_profit",
        reason: "take_profit",
        slippagePct: 0,
        time,
      });
      changed = true;
    }
  }

  for (const order of [...next.pending]) {
    const price = prices[order.symbol];
    if (!(price > 0)) continue;
    const hit = order.side === "buy" ? price <= order.limitPrice : price >= order.limitPrice;
    if (!hit) continue;
    next = { ...next, pending: next.pending.filter((item) => item.id !== order.id) };
    if (order.side === "buy") {
      if (order.shares * price > next.cash + 0.01) {
        next = pushAudit(next, { kind: "risk", symbol: order.symbol, time, message: `${order.symbol} 限价到了，但现金已经不够，挂单已取消。` });
      } else {
        next = applyBuy(next, order.symbol, order.shares, price, order.stopLoss, order.takeProfit, {
          orderType: "limit",
          reason: "limit_fill",
          slippagePct: 0,
          time,
        });
      }
    } else {
      const held = positionOf(next, order.symbol);
      if (!held) {
        next = pushAudit(next, { kind: "risk", symbol: order.symbol, time, message: `${order.symbol} 卖出限价到了，但已经没有持仓。` });
      } else {
        next = applySell(next, order.symbol, Math.min(order.shares, held.shares), price, {
          orderType: "limit",
          reason: "limit_fill",
          slippagePct: 0,
          time,
        });
      }
    }
    changed = true;
  }

  if (!changed) return book;
  return pushCurve(next, time, prices);
}

export function sharesFromUsd(usd: number, price: number, cash: number): number {
  if (!(usd > 0) || !(price > 0)) return 0;
  let shares = Math.floor((Math.min(usd, cash) / price) * 10000) / 10000;
  while (shares > 0 && round(shares * price) > cash + 0.009) {
    shares = round(shares - 0.0001, 4);
  }
  return Math.max(0, shares);
}
