import { getEtf, normalizeHoldingTicker, type EtfDataset, type Holding } from "./etf-holdings";

export type SharedName = {
  ticker: string;
  name: string;
  nameZh: string;
  weights: Record<string, number>;
  overlapWeight: number;
};

export type PairOverlap = {
  a: string;
  b: string;
  overlapPct: number;
  sharedCount: number;
};

export type OverlapResult = {
  funds: EtfDataset[];
  coverage: Record<string, number>;
  pairs: PairOverlap[];
  basketOverlapPct: number;
  shared: SharedName[];
  tipKey: "clone" | "heavy" | "moderate" | "distinct";
};

function weightMap(fund: EtfDataset): Map<string, Holding> {
  const map = new Map<string, Holding>();
  for (const holding of fund.holdings) {
    const key = normalizeHoldingTicker(holding.ticker);
    const prev = map.get(key);
    if (prev) {
      map.set(key, { ...prev, weight: prev.weight + holding.weight });
    } else {
      map.set(key, { ...holding, ticker: key === "GOOG" ? "GOOGL/GOOG" : holding.ticker });
    }
  }
  return map;
}

function pairOverlap(a: EtfDataset, b: EtfDataset): PairOverlap {
  const mb = weightMap(b);
  let sum = 0;
  let sharedCount = 0;
  for (const [key, ha] of weightMap(a)) {
    const hb = mb.get(key);
    if (!hb) continue;
    sharedCount += 1;
    sum += Math.min(ha.weight, hb.weight);
  }
  return { a: a.symbol, b: b.symbol, overlapPct: sum, sharedCount };
}

export function analyzeOverlap(symbols: string[]): OverlapResult {
  const funds = symbols.map((s) => getEtf(s)).filter((f): f is EtfDataset => Boolean(f));
  if (funds.length < 2) {
    throw new Error("NEED_TWO");
  }
  const maps = funds.map(weightMap);
  const coverage: Record<string, number> = {};
  for (const fund of funds) {
    coverage[fund.symbol] = fund.holdings.reduce((s, h) => s + h.weight, 0);
  }

  const pairs: PairOverlap[] = [];
  for (let i = 0; i < funds.length; i++) {
    for (let j = i + 1; j < funds.length; j++) {
      pairs.push(pairOverlap(funds[i], funds[j]));
    }
  }

  const keys = new Set<string>();
  maps.forEach((m) => m.forEach((_, k) => keys.add(k)));
  const shared: SharedName[] = [];
  let basket = 0;
  for (const key of keys) {
    const present = maps.map((m) => m.get(key)).filter(Boolean) as Holding[];
    if (present.length < 2) continue;
    const weights: Record<string, number> = {};
    funds.forEach((fund, i) => {
      const hit = maps[i].get(key);
      if (hit) weights[fund.symbol] = hit.weight;
    });
    const overlapWeight = Math.min(...present.map((h) => h.weight));
    if (present.length === funds.length) basket += overlapWeight;
    const sample = present[0];
    shared.push({
      ticker: sample.ticker,
      name: sample.name,
      nameZh: sample.nameZh,
      weights,
      overlapWeight,
    });
  }
  shared.sort((a, b) => b.overlapWeight - a.overlapWeight);

  const avgPair = pairs.reduce((s, p) => s + p.overlapPct, 0) / pairs.length;
  const tipKey = avgPair >= 80 ? "clone" : avgPair >= 45 ? "heavy" : avgPair >= 20 ? "moderate" : "distinct";

  return {
    funds,
    coverage,
    pairs,
    basketOverlapPct: funds.length === 2 ? pairs[0].overlapPct : basket,
    shared: shared.slice(0, 12),
    tipKey,
  };
}
