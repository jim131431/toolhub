export type Lang = "en" | "zh";

export type RangeKey = "1y" | "3y" | "5y" | "10y";

export type PricePoint = {
  t: number;
  c: number;
};

export type HistoryPayload = {
  symbol: string;
  name: string;
  currency: string;
  interval: "1wk" | "1mo";
  range: RangeKey;
  prices: PricePoint[];
  source: "Yahoo Finance";
  fetchedAt: string;
  cached: boolean;
};

export type Mode = "dca" | "lump";

export type BenchmarkKind = "spy" | "cash";

export type SeriesPoint = {
  t: number;
  value: number;
  invested: number;
  bench: number;
};

export type BacktestResult = {
  invested: number;
  finalValue: number;
  totalReturn: number;
  totalReturnPct: number;
  cagr: number | null;
  cagrLabel: "cagr" | "irr";
  maxDrawdown: number;
  benchFinal: number;
  benchReturnPct: number;
  benchCagr: number | null;
  years: number;
  start: number;
  end: number;
  series: SeriesPoint[];
  contributions: number;
  note?: string;
};
