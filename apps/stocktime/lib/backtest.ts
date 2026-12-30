import type { BacktestResult, BenchmarkKind, Mode, PricePoint, SeriesPoint } from "./types";

const CASH_ANNUAL = 0.04;

function monthKey(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
}

function yearsBetween(start: number, end: number): number {
  return Math.max((end - start) / (365.25 * 24 * 3600 * 1000), 1 / 12);
}

function irrAnnual(cashflows: { t: number; amount: number }[]): number | null {
  if (cashflows.length < 2) return null;
  const t0 = cashflows[0].t;
  const npv = (r: number) =>
    cashflows.reduce((sum, cf) => {
      const years = (cf.t - t0) / (365.25 * 24 * 3600 * 1000);
      return sum + cf.amount / Math.pow(1 + r, years);
    }, 0);
  let lo = -0.99;
  let hi = 5;
  let fLo = npv(lo);
  let fHi = npv(hi);
  if (fLo * fHi > 0) {
    hi = 20;
    fHi = npv(hi);
    if (fLo * fHi > 0) return null;
  }
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-7) return mid;
    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }
  return (lo + hi) / 2;
}

function maxDrawdown(values: number[]): number {
  let peak = values[0] ?? 0;
  let dd = 0;
  for (const v of values) {
    if (v > peak) peak = v;
    if (peak > 0) dd = Math.min(dd, v / peak - 1);
  }
  return dd;
}

function alignBenchmark(asset: PricePoint[], bench: PricePoint[]): PricePoint[] {
  if (!bench.length) return asset.map((p) => ({ t: p.t, c: 1 }));
  const out: PricePoint[] = [];
  let j = 0;
  for (const p of asset) {
    while (j + 1 < bench.length && Math.abs(bench[j + 1].t - p.t) <= Math.abs(bench[j].t - p.t)) {
      j += 1;
    }
    out.push({ t: p.t, c: bench[j].c });
  }
  return out;
}

export function runBacktest(opts: {
  prices: PricePoint[];
  benchPrices: PricePoint[] | null;
  mode: Mode;
  amount: number;
  benchmark: BenchmarkKind;
}): BacktestResult {
  const prices = opts.prices.filter((p) => p.c > 0);
  if (prices.length < 2) {
    throw new Error("NO_DATA");
  }
  const amount = opts.amount;
  const benchAligned =
    opts.benchmark === "spy" && opts.benchPrices
      ? alignBenchmark(prices, opts.benchPrices)
      : prices.map((p) => ({ t: p.t, c: 1 }));

  let shares = 0;
  let invested = 0;
  let benchShares = 0;
  let cash = 0;
  let lastMonth = "";
  let contributions = 0;
  const series: SeriesPoint[] = [];
  const nav: number[] = [];
  let units = 0;
  const flows: { t: number; amount: number }[] = [];
  const cashMonthly = Math.pow(1 + CASH_ANNUAL, 1 / 12) - 1;
  let lastCashMonth = monthKey(prices[0].t);

  const buy = (i: number, dollars: number) => {
    shares += dollars / prices[i].c;
    invested += dollars;
    contributions += 1;
    flows.push({ t: prices[i].t, amount: -dollars });
    if (opts.benchmark === "spy") {
      benchShares += dollars / benchAligned[i].c;
    } else {
      cash += dollars;
    }
    const unitPrice = units === 0 ? 1 : (series.length ? nav[nav.length - 1] : 1);
    const px = units === 0 ? 1 : unitPrice;
    units += dollars / px;
  };

  if (opts.mode === "lump") {
    buy(0, amount);
  }

  for (let i = 0; i < prices.length; i++) {
    const mk = monthKey(prices[i].t);
    if (opts.benchmark === "cash" && mk !== lastCashMonth) {
      cash *= 1 + cashMonthly;
      lastCashMonth = mk;
    }
    if (opts.mode === "dca" && mk !== lastMonth) {
      buy(i, amount);
      lastMonth = mk;
    }
    const value = shares * prices[i].c;
    const bench = opts.benchmark === "spy" ? benchShares * benchAligned[i].c : cash;
    series.push({ t: prices[i].t, value, invested, bench });
    const unitNav = units > 0 ? value / units : 1;
    nav.push(unitNav);
  }

  const finalValue = series[series.length - 1].value;
  const benchFinal = series[series.length - 1].bench;
  const start = prices[0].t;
  const end = prices[prices.length - 1].t;
  const years = yearsBetween(start, end);
  const totalReturn = finalValue - invested;
  const totalReturnPct = invested > 0 ? finalValue / invested - 1 : 0;
  const benchReturnPct = invested > 0 ? benchFinal / invested - 1 : 0;

  let cagr: number | null = null;
  let benchCagr: number | null = null;
  let cagrLabel: "cagr" | "irr" = "cagr";
  if (opts.mode === "lump" && invested > 0 && years > 0) {
    cagr = Math.pow(finalValue / invested, 1 / years) - 1;
    benchCagr = Math.pow(benchFinal / invested, 1 / years) - 1;
  } else {
    cagrLabel = "irr";
    cagr = irrAnnual([...flows, { t: end, amount: finalValue }]);
    const benchFlows =
      opts.mode === "lump"
        ? [
            { t: start, amount: -invested },
            { t: end, amount: benchFinal },
          ]
        : [...flows, { t: end, amount: benchFinal }];
    benchCagr = irrAnnual(benchFlows);
  }

  return {
    invested,
    finalValue,
    totalReturn,
    totalReturnPct,
    cagr,
    cagrLabel,
    maxDrawdown: maxDrawdown(nav),
    benchFinal,
    benchReturnPct,
    benchCagr,
    years,
    start,
    end,
    series,
    contributions,
  };
}

export function formatUsd(n: number, lang: "en" | "zh", digits = 0): string {
  const abs = Math.abs(n);
  const formatted = new Intl.NumberFormat(lang === "zh" ? "zh-CN" : "en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(abs);
  return n < 0 ? `-${formatted}` : formatted;
}

export function formatPct(n: number | null, digits = 1): string {
  if (n === null || !Number.isFinite(n)) return "—";
  const pct = n * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(digits)}%`;
}

export function formatDate(t: number, lang: "en" | "zh"): string {
  return new Intl.DateTimeFormat(lang === "zh" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(t));
}
