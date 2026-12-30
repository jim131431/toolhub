export type ApiOk<T> = {
  ok: true;
  source: string;
  fetchedAt: string;
  cached?: boolean;
  data: T;
};

export type ApiErr = {
  ok: false;
  source: string;
  fetchedAt: string;
  error: string;
};

export type ApiResult<T> = ApiOk<T> | ApiErr;

export type QuoteRow = {
  symbol: string;
  name: string | null;
  exchange: string | null;
  quoteType: string | null;
  currency: string | null;
  marketState: string | null;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  previousClose: number | null;
  open: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  avgVolume3Month: number | null;
  marketCap: number | null;
  trailingPE: number | null;
  forwardPE: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  bid: number | null;
  ask: number | null;
  regularMarketTime: number | null;
  preMarketPrice: number | null;
  postMarketPrice: number | null;
};

export type ChartBar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type ChartPayload = {
  symbol: string;
  name: string | null;
  currency: string | null;
  exchange: string | null;
  interval: string;
  range: string;
  timezone: string | null;
  regularMarketPrice: number | null;
  regularMarketTime: number | null;
  previousClose: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  bars: ChartBar[];
};

export type SearchHit = {
  symbol: string;
  name: string;
  exchange: string | null;
  quoteType: string | null;
  zhName?: string | null;
};

export type IpoDeal = {
  id: string;
  companyName: string;
  ticker: string | null;
  exchange: string | null;
  priceRange: string | null;
  offerPrice: number | null;
  sharesOffered: number | null;
  dealSize: number | null;
  expectedDate: string | null;
  pricedDate: string | null;
  filedDate: string | null;
  status: string;
  statusGroup: "upcoming" | "priced" | "filed" | "withdrawn" | "other";
  industry: string | null;
  underwriters: string | null;
  source: string;
  filingUrl: string | null;
  note: string | null;
};

export type IpoSourceStatus = {
  name: string;
  ok: boolean;
  fetchedAt: string;
  error: string | null;
  count: number;
};

export type SecFiling = {
  form: string;
  filingDate: string;
  reportDate: string | null;
  accessionNumber: string;
  primaryDocument: string | null;
  description: string | null;
  url: string;
  items: string | null;
};

export type PaperPosition = {
  symbol?: string;
  ticker?: string;
  side?: string;
  shares?: number;
  qty?: number;
  quantity?: number;
  entry_price?: number;
  avg_price?: number;
  stop_price?: number;
  stop?: number;
  market_price?: number;
  market_value?: number;
  unrealized_pnl?: number;
  opened_at?: string;
  thesis?: string;
  [key: string]: unknown;
};

export type PaperAccount = {
  mode: string;
  currency: string;
  starting_equity: number;
  current_equity: number;
  daily_realized_pnl: number;
  daily_unrealized_pnl: number;
  max_risk_per_trade_pct: number;
  daily_loss_limit_pct: number;
  max_total_exposure_pct: number;
  leverage_allowed: boolean;
  desk_locked: boolean;
  open_positions: PaperPosition[];
  updated_at: string;
};

export type LedgerEvent = {
  timestamp?: string;
  event?: string;
  stage?: string;
  asset?: string;
  source_file?: string;
  [key: string]: unknown;
};

export type TimeframeKey = "1D" | "5D" | "1M" | "3M" | "6M" | "1Y";
