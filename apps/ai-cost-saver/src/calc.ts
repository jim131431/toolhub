import { MODELS, type Model } from "./data.ts";

export type Usage = {
  dailyMessages: number;
  codingPerWeek: number;
  docsPerWeek: number;
  heavy: boolean;
};

export type PriceOptions = {
  useJan2027Flash: boolean;
  deepseekOffPeak: boolean;
};

export type TokenEstimate = {
  chatTurns: number;
  codingSessions: number;
  docSessions: number;
  inputTokens: number;
  outputTokens: number;
};

export const DAYS_PER_MONTH = 30;
export const WEEKS_PER_MONTH = 30 / 7;

/** Plain-language token stand-ins. These are estimates, not billed counts. */
export const TOKEN_ASSUMPTIONS = {
  chat: { input: 480, output: 320 },
  coding: { input: 14_000, output: 3_500 },
  docs: { input: 18_000, output: 1_800 },
  heavyInput: 1.35,
  heavyOutput: 1.9,
  typicalPrompt: { input: 800, output: 400 },
} as const;

export function estimateTokens(usage: Usage): TokenEstimate {
  const chatTurns = usage.dailyMessages * DAYS_PER_MONTH;
  const codingSessions = usage.codingPerWeek * WEEKS_PER_MONTH;
  const docSessions = usage.docsPerWeek * WEEKS_PER_MONTH;

  let inputTokens =
    chatTurns * TOKEN_ASSUMPTIONS.chat.input +
    codingSessions * TOKEN_ASSUMPTIONS.coding.input +
    docSessions * TOKEN_ASSUMPTIONS.docs.input;
  let outputTokens =
    chatTurns * TOKEN_ASSUMPTIONS.chat.output +
    codingSessions * TOKEN_ASSUMPTIONS.coding.output +
    docSessions * TOKEN_ASSUMPTIONS.docs.output;

  if (usage.heavy) {
    inputTokens *= TOKEN_ASSUMPTIONS.heavyInput;
    outputTokens *= TOKEN_ASSUMPTIONS.heavyOutput;
  }

  return { chatTurns, codingSessions, docSessions, inputTokens, outputTokens };
}

export function ratesFor(model: Model, options: PriceOptions): { input: number; output: number } {
  if (options.useJan2027Flash && model.alt?.jan2027) return model.alt.jan2027;
  if (options.deepseekOffPeak && model.alt?.offPeak) return model.alt.offPeak;
  return { input: model.input, output: model.output };
}

export function monthlyApiCost(model: Model, usage: Usage, options: PriceOptions): number {
  const tokens = estimateTokens(usage);
  const rates = ratesFor(model, options);
  return (tokens.inputTokens / 1_000_000) * rates.input + (tokens.outputTokens / 1_000_000) * rates.output;
}

export function costPerHundredPrompts(model: Model, options: PriceOptions): number {
  const rates = ratesFor(model, options);
  const { input, output } = TOKEN_ASSUMPTIONS.typicalPrompt;
  return 100 * ((input / 1_000_000) * rates.input + (output / 1_000_000) * rates.output);
}

export function formatUsd(value: number, digits = 2): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${value < 0 ? "-" : ""}$${formatted}`;
}

export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return Math.round(value).toString();
}

export function formatContext(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 2)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(value);
}

export type VerdictKind = "save" | "keep" | "close";

export function verdictKind(apiCost: number, planPrice: number): VerdictKind {
  const delta = planPrice - apiCost;
  if (Math.abs(delta) < 1) return "close";
  return delta > 0 ? "save" : "keep";
}

export function cheapestCurrent(usage: Usage, options: PriceOptions): { model: Model; cost: number } {
  const current = MODELS.filter((model) => model.status === "current");
  let best = current[0];
  let bestCost = monthlyApiCost(best, usage, options);
  for (const model of current.slice(1)) {
    const cost = monthlyApiCost(model, usage, options);
    if (cost < bestCost) {
      best = model;
      bestCost = cost;
    }
  }
  return { model: best, cost: bestCost };
}

export const PRESETS = {
  light: { dailyMessages: 20, codingPerWeek: 1, docsPerWeek: 1, heavy: false },
  regular: { dailyMessages: 50, codingPerWeek: 3, docsPerWeek: 2, heavy: false },
  power: { dailyMessages: 150, codingPerWeek: 8, docsPerWeek: 4, heavy: true },
} as const;
