export type Holding = {
  ticker: string;
  name: string;
  nameZh: string;
  weight: number;
};

export type EtfDataset = {
  symbol: string;
  name: string;
  nameZh: string;
  asOf: string;
  source: string;
  sourceZh: string;
  holdingsCount: number;
  holdings: Holding[];
};

const NAMES: Record<string, { en: string; zh: string }> = {
  AAPL: { en: "Apple", zh: "苹果" },
  MSFT: { en: "Microsoft", zh: "微软" },
  NVDA: { en: "NVIDIA", zh: "英伟达" },
  AMZN: { en: "Amazon", zh: "亚马逊" },
  GOOGL: { en: "Alphabet A", zh: "谷歌 A" },
  GOOG: { en: "Alphabet C", zh: "谷歌 C" },
  META: { en: "Meta", zh: "Meta" },
  AVGO: { en: "Broadcom", zh: "博通" },
  TSLA: { en: "Tesla", zh: "特斯拉" },
  "BRK.B": { en: "Berkshire Hathaway", zh: "伯克希尔" },
  LLY: { en: "Eli Lilly", zh: "礼来" },
  MU: { en: "Micron", zh: "美光" },
  JPM: { en: "JPMorgan", zh: "摩根大通" },
  AMD: { en: "AMD", zh: "超威" },
  V: { en: "Visa", zh: "维萨" },
  XOM: { en: "ExxonMobil", zh: "埃克森美孚" },
  JNJ: { en: "Johnson & Johnson", zh: "强生" },
  WMT: { en: "Walmart", zh: "沃尔玛" },
  MA: { en: "Mastercard", zh: "万事达" },
  CSCO: { en: "Cisco", zh: "思科" },
  ABBV: { en: "AbbVie", zh: "艾伯维" },
  PLTR: { en: "Palantir", zh: "Palantir" },
  COST: { en: "Costco", zh: "好市多" },
  CVX: { en: "Chevron", zh: "雪佛龙" },
  PANW: { en: "Palo Alto Networks", zh: "Palo Alto" },
  PG: { en: "Procter & Gamble", zh: "宝洁" },
  KO: { en: "Coca-Cola", zh: "可口可乐" },
  SPCX: { en: "SpaceX", zh: "SpaceX" },
  ANT: { en: "Anthropic", zh: "Anthropic" },
  NFLX: { en: "Netflix", zh: "奈飞" },
  CRWD: { en: "CrowdStrike", zh: "CrowdStrike" },
  AMGN: { en: "Amgen", zh: "安进" },
  AMAT: { en: "Applied Materials", zh: "应用材料" },
  LIN: { en: "Linde", zh: "林德" },
  INTC: { en: "Intel", zh: "英特尔" },
  TXN: { en: "Texas Instruments", zh: "德州仪器" },
  LRCX: { en: "Lam Research", zh: "泛林" },
  IBM: { en: "IBM", zh: "IBM" },
  ORCL: { en: "Oracle", zh: "甲骨文" },
  ANET: { en: "Arista", zh: "Arista" },
  APH: { en: "Amphenol", zh: "安费诺" },
  KLAC: { en: "KLA", zh: "科磊" },
  QCOM: { en: "Qualcomm", zh: "高通" },
  ADI: { en: "Analog Devices", zh: "亚德诺" },
  CRM: { en: "Salesforce", zh: "赛富时" },
  ACN: { en: "Accenture", zh: "埃森哲" },
  STX: { en: "Seagate", zh: "希捷" },
  MRVL: { en: "Marvell", zh: "迈威尔" },
  VZ: { en: "Verizon", zh: "威瑞森" },
  ABT: { en: "Abbott", zh: "雅培" },
  PEP: { en: "PepsiCo", zh: "百事" },
  UNH: { en: "UnitedHealth", zh: "联合健康" },
  MRK: { en: "Merck", zh: "默沙东" },
  COP: { en: "ConocoPhillips", zh: "康菲石油" },
  HD: { en: "Home Depot", zh: "家得宝" },
  MO: { en: "Altria", zh: "奥驰亚" },
  LMT: { en: "Lockheed Martin", zh: "洛克希德·马丁" },
  ADP: { en: "ADP", zh: "ADP" },
  BMY: { en: "Bristol Myers", zh: "百时美施贵宝" },
  CMCSA: { en: "Comcast", zh: "康卡斯特" },
  BX: { en: "Blackstone", zh: "黑石" },
  UPS: { en: "UPS", zh: "联合包裹" },
  EOG: { en: "EOG Resources", zh: "EOG" },
  TGT: { en: "Target", zh: "塔吉特" },
  SLB: { en: "SLB", zh: "斯伦贝谢" },
  KMB: { en: "Kimberly-Clark", zh: "金佰利" },
  TEM: { en: "Tempus AI", zh: "Tempus AI" },
  OPENAI: { en: "OpenAI", zh: "OpenAI" },
  CRCL: { en: "Circle", zh: "Circle" },
  TWST: { en: "Twist Bioscience", zh: "Twist" },
  COIN: { en: "Coinbase", zh: "Coinbase" },
  SHOP: { en: "Shopify", zh: "Shopify" },
  CBRS: { en: "Cerebras", zh: "Cerebras" },
  CRWV: { en: "CoreWeave", zh: "CoreWeave" },
  TXG: { en: "10x Genomics", zh: "10x Genomics" },
  HOOD: { en: "Robinhood", zh: "Robinhood" },
  XYZ: { en: "Block", zh: "Block" },
  CRSP: { en: "CRISPR Therapeutics", zh: "CRISPR" },
  NTLA: { en: "Intellia", zh: "Intellia" },
};

function h(ticker: string, weight: number): Holding {
  const n = NAMES[ticker] || { en: ticker, zh: ticker };
  return { ticker, name: n.en, nameZh: n.zh, weight };
}

export const ETF_UNIVERSE: EtfDataset[] = [
  {
    symbol: "VOO",
    name: "Vanguard S&P 500 ETF",
    nameZh: "先锋标普 500 ETF",
    asOf: "2026-11-30",
    source: "Vanguard month-end holdings file",
    sourceZh: "先锋基金月末持仓文件",
    holdingsCount: 503,
    holdings: [
      h("AAPL", 8.15), h("NVDA", 5.83), h("MSFT", 5.71), h("AMZN", 4.01), h("GOOGL", 2.74),
      h("AVGO", 2.43), h("META", 2.2), h("GOOG", 2.19), h("TSLA", 1.84), h("LLY", 1.76),
      h("BRK.B", 1.69), h("JPM", 1.35), h("MU", 1.23), h("V", 1.13), h("AMD", 1.1),
      h("XOM", 1.05), h("JNJ", 1.03), h("WMT", 0.91), h("MA", 0.85), h("ABBV", 0.81),
      h("COST", 0.76), h("CVX", 0.66), h("PG", 0.63), h("PLTR", 0.61), h("CSCO", 0.61),
    ],
  },
  {
    symbol: "SPY",
    name: "SPDR S&P 500 ETF Trust",
    nameZh: "SPDR 标普 500 ETF",
    asOf: "2026-12-28",
    source: "State Street daily holdings file",
    sourceZh: "道富每日持仓文件",
    holdingsCount: 505,
    holdings: [
      h("AAPL", 7.815), h("MSFT", 5.388), h("NVDA", 5.348), h("AMZN", 4.219), h("AVGO", 3.018),
      h("GOOGL", 2.673), h("META", 2.526), h("GOOG", 2.145), h("BRK.B", 1.704), h("TSLA", 1.703),
      h("LLY", 1.684), h("MU", 1.321), h("JPM", 1.294), h("AMD", 1.242), h("V", 1.206),
      h("XOM", 1.03), h("JNJ", 0.976), h("WMT", 0.864), h("MA", 0.858), h("CSCO", 0.814),
      h("ABBV", 0.811), h("PLTR", 0.746), h("COST", 0.73), h("CVX", 0.656), h("PANW", 0.641),
    ],
  },
  {
    symbol: "QQQ",
    name: "Invesco QQQ Trust",
    nameZh: "景顺 QQQ 信托",
    asOf: "2026-12-25",
    source: "Invesco holdings, published via StockAnalysis / StockFit",
    sourceZh: "景顺持仓，经 StockAnalysis / StockFit 公开披露",
    holdingsCount: 101,
    holdings: [
      h("AAPL", 7.53), h("MSFT", 5.2), h("NVDA", 5.12), h("AMZN", 4.45), h("AVGO", 4.27),
      h("META", 3.66), h("SPCX", 3.54), h("TSLA", 3.49), h("MU", 3.46), h("AMD", 3.45),
      h("WMT", 3.02), h("ANT", 2.94), h("GOOGL", 2.59), h("GOOG", 2.42), h("CSCO", 2.28),
      h("PLTR", 2.08), h("COST", 2.02), h("PANW", 1.78), h("INTC", 1.31), h("NFLX", 1.17),
      h("TXN", 1.16), h("CRWD", 1.16), h("AMGN", 1.12), h("AMAT", 1.02), h("LIN", 1.01),
    ],
  },
  {
    symbol: "VTI",
    name: "Vanguard Total Stock Market ETF",
    nameZh: "先锋全市场 ETF",
    asOf: "2026-11-30",
    source: "Vanguard month-end holdings file",
    sourceZh: "先锋基金月末持仓文件",
    holdingsCount: 3448,
    holdings: [
      h("AAPL", 7.3), h("MSFT", 5.11), h("NVDA", 4.93), h("AMZN", 3.55), h("GOOGL", 2.45),
      h("AVGO", 2.18), h("META", 1.97), h("GOOG", 1.93), h("LLY", 1.67), h("TSLA", 1.65),
      h("BRK.B", 1.45), h("JPM", 1.21), h("MU", 1.1), h("V", 1.03), h("AMD", 0.99),
      h("XOM", 0.95), h("JNJ", 0.92), h("WMT", 0.8), h("MA", 0.73), h("ABBV", 0.73),
      h("COST", 0.68), h("PG", 0.57), h("CVX", 0.56), h("KO", 0.52), h("PLTR", 0.52),
    ],
  },
  {
    symbol: "SCHD",
    name: "Schwab U.S. Dividend Equity ETF",
    nameZh: "嘉信美国红利股 ETF",
    asOf: "2026-12-25",
    source: "Schwab published holdings, compiled by StockAnalysis / Finnhub",
    sourceZh: "嘉信公开持仓，经 StockAnalysis / Finnhub 汇总",
    holdingsCount: 99,
    holdings: [
      h("VZ", 4.35), h("TXN", 4.18), h("ABT", 4.13), h("PG", 4.11), h("PEP", 4.07),
      h("KO", 4.03), h("QCOM", 4.01), h("AMGN", 4.01), h("UNH", 3.96), h("MRK", 3.95),
      h("CVX", 3.95), h("COP", 3.88), h("HD", 3.78), h("ACN", 3.21), h("MO", 3.1),
      h("LMT", 3.06), h("ADP", 3.02), h("BMY", 2.78), h("CMCSA", 2.33), h("BX", 2.09),
      h("UPS", 2.08), h("EOG", 1.84), h("TGT", 1.73), h("SLB", 1.67), h("KMB", 1.53),
    ],
  },
  {
    symbol: "VGT",
    name: "Vanguard Information Technology ETF",
    nameZh: "先锋信息技术 ETF",
    asOf: "2026-11-30",
    source: "Vanguard month-end holdings file",
    sourceZh: "先锋基金月末持仓文件",
    holdingsCount: 324,
    holdings: [
      h("AAPL", 19.86), h("NVDA", 12.53), h("MSFT", 12.45), h("AVGO", 4.15), h("MU", 3.42),
      h("AMD", 3.06), h("CSCO", 1.73), h("PLTR", 1.65), h("PANW", 1.49), h("INTC", 1.22),
      h("AMAT", 1.18), h("TXN", 1.17), h("LRCX", 1.11), h("CRWD", 1.07), h("IBM", 1.04),
      h("ORCL", 0.91), h("ANET", 0.9), h("APH", 0.89), h("KLAC", 0.87), h("QCOM", 0.84),
      h("ADI", 0.79), h("CRM", 0.72), h("ACN", 0.69), h("STX", 0.58), h("MRVL", 0.57),
    ],
  },
  {
    symbol: "ARKK",
    name: "ARK Innovation ETF",
    nameZh: "ARK 创新 ETF",
    asOf: "2026-12-29",
    source: "ARK daily holdings file",
    sourceZh: "ARK 每日持仓文件",
    holdingsCount: 43,
    holdings: [
      h("TSLA", 11.51), h("SPCX", 9.83), h("TEM", 5.36), h("OPENAI", 4.52), h("ANT", 4.32),
      h("CRCL", 3.52), h("TWST", 3.45), h("COIN", 3.18), h("SHOP", 2.96), h("PLTR", 2.89),
      h("CBRS", 2.86), h("CRWV", 2.86), h("TXG", 2.81), h("HOOD", 2.6), h("AMD", 2.58),
      h("XYZ", 2.55), h("CRSP", 2.46), h("AMZN", 2.28), h("META", 2.05), h("NTLA", 1.94),
    ],
  },
];

export function getEtf(symbol: string): EtfDataset | undefined {
  return ETF_UNIVERSE.find((e) => e.symbol === symbol);
}

export function normalizeHoldingTicker(ticker: string): string {
  const t = ticker.toUpperCase().replace(/\s+/g, "").replace("-", ".");
  if (t === "BRKB" || t === "BRK.B") return "BRK.B";
  if (t === "GOOG" || t === "GOOGL") return "GOOG";
  return t;
}
