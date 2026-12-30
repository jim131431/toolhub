import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MODELS } from "./data.ts";
import {
  cheapestCurrent,
  costPerHundredPrompts,
  estimateTokens,
  monthlyApiCost,
  PRESETS,
  verdictKind,
} from "./calc.ts";

const options = { useJan2027Flash: false, deepseekOffPeak: false };

describe("token estimates", () => {
  it("scales chat turns with daily messages", () => {
    const light = estimateTokens(PRESETS.light);
    const regular = estimateTokens(PRESETS.regular);
    assert.equal(light.chatTurns, 600);
    assert.equal(regular.chatTurns, 1500);
    assert.ok(regular.inputTokens > light.inputTokens);
  });

  it("raises output more than input when heavy usage is on", () => {
    const base = estimateTokens({ ...PRESETS.regular, heavy: false });
    const heavy = estimateTokens({ ...PRESETS.regular, heavy: true });
    assert.ok(heavy.outputTokens / base.outputTokens > heavy.inputTokens / base.inputTokens);
  });
});

describe("pricing math", () => {
  it("prices a known model from published rates", () => {
    const luna = MODELS.find((model) => model.id === "gpt-6-luna");
    assert.ok(luna);
    const cost = monthlyApiCost(luna, PRESETS.light, options);
    assert.ok(cost > 0);
    assert.ok(cost < 2);
  });

  it("uses January Flash rates when the toggle is on", () => {
    const flash = MODELS.find((model) => model.id === "gemini-3-8-flash");
    assert.ok(flash);
    const now = monthlyApiCost(flash, PRESETS.regular, options);
    const later = monthlyApiCost(flash, PRESETS.regular, { ...options, useJan2027Flash: true });
    assert.ok(later > now * 1.9);
  });

  it("computes cost per 100 typical prompts", () => {
    const sol = MODELS.find((model) => model.id === "gpt-6-2-sol");
    assert.ok(sol);
    const cost = costPerHundredPrompts(sol, options);
    assert.equal(Number(cost.toFixed(2)), 0.56);
  });
});

describe("verdict", () => {
  it("recommends API when the bill is clearly lower", () => {
    assert.equal(verdictKind(3.6, 20), "save");
  });

  it("recommends the subscription when API is clearly higher", () => {
    assert.equal(verdictKind(38, 20), "keep");
  });

  it("finds a current cheapest model", () => {
    const best = cheapestCurrent(PRESETS.regular, options);
    assert.equal(best.model.status, "current");
    assert.ok(best.cost > 0);
  });
});
