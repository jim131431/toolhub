import type { LedgerEvent, PaperAccount, PaperPosition } from "@/lib/types";

export function parseLedgerText(raw: string): LedgerEvent[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LedgerEvent);
}

export function normalizeAccount(input: unknown): PaperAccount {
  if (!input || typeof input !== "object") {
    throw new Error("账户文件不是有效的 JSON 对象。");
  }
  const row = input as Record<string, unknown>;
  const positions = Array.isArray(row.open_positions) ? (row.open_positions as PaperPosition[]) : [];
  return {
    mode: String(row.mode || "paper"),
    currency: String(row.currency || "USD"),
    starting_equity: Number(row.starting_equity ?? 100000),
    current_equity: Number(row.current_equity ?? 100000),
    daily_realized_pnl: Number(row.daily_realized_pnl ?? 0),
    daily_unrealized_pnl: Number(row.daily_unrealized_pnl ?? 0),
    max_risk_per_trade_pct: Number(row.max_risk_per_trade_pct ?? 2),
    daily_loss_limit_pct: Number(row.daily_loss_limit_pct ?? 5),
    max_total_exposure_pct: Number(row.max_total_exposure_pct ?? 50),
    leverage_allowed: Boolean(row.leverage_allowed),
    desk_locked: Boolean(row.desk_locked),
    open_positions: positions,
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

export function positionSymbol(pos: PaperPosition): string {
  return String(pos.symbol || pos.ticker || "").toUpperCase();
}

export function positionShares(pos: PaperPosition): number {
  return Number(pos.shares ?? pos.qty ?? pos.quantity ?? 0);
}

export function positionEntry(pos: PaperPosition): number {
  return Number(pos.entry_price ?? pos.avg_price ?? 0);
}

export function positionStop(pos: PaperPosition): number | null {
  const value = pos.stop_price ?? pos.stop;
  return typeof value === "number" ? value : value ? Number(value) : null;
}

export type PipelineCard = {
  asset: string;
  events: LedgerEvent[];
  outcome: string;
  plain: string;
};

function textField(event: LedgerEvent, key: string): string {
  const value = event[key];
  return typeof value === "string" ? value : "";
}

export function buildPipelines(ledger: LedgerEvent[]): PipelineCard[] {
  const byAsset = new Map<string, LedgerEvent[]>();
  for (const event of ledger) {
    const asset = String(event.asset || "").toUpperCase();
    if (!asset || asset === "DESK_SUMMARY") continue;
    const list = byAsset.get(asset) || [];
    list.push(event);
    byAsset.set(asset, list);
  }

  return [...byAsset.entries()].map(([asset, events]) => {
    const last = events[events.length - 1];
    const outcome = textField(last, "8_final_outcome") || String(last.event || "");
    return {
      asset,
      events,
      outcome,
      plain: explainOutcome(asset, events, outcome),
    };
  });
}

function explainOutcome(asset: string, events: LedgerEvent[], outcome: string): string {
  const last = events[events.length - 1];
  const failed = textField(last, "9_failed_assumptions");
  if (outcome.includes("NO_TRADE") || outcome.includes("REJECT")) {
    return `${asset} 最后没有下单。${failed ? `原因大意：${failed}` : "审核没有通过。"}`;
  }
  if (outcome.includes("OPEN")) {
    return `${asset} 还在审核流程里，后面的岗位还没给出最终结论。`;
  }
  return `${asset} 最新事件：${String(last.event || "未知")}`;
}

export function stageLabel(stage: string | undefined): string {
  switch ((stage || "").toUpperCase()) {
    case "SCOUT":
      return "侦察 Scout";
    case "ANALYST":
      return "分析 Analyst";
    case "SKEPTIC":
      return "挑刺 Skeptic";
    case "RISK":
      return "风控 Risk";
    case "EXECUTOR":
      return "执行 Executor";
    case "LOGGER":
      return "记录 Logger";
    default:
      return stage || "未知岗位";
  }
}

export function eventTime(event: LedgerEvent): string {
  return String(event["1_timestamp"] || event.timestamp || "");
}
