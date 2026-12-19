import { describe, expect, test } from "bun:test";
import { COMBINATIONS, percentile, pickWinner, profileOf, type AgentData, type Profile } from "./matrix";
import type { Case } from "./cases";
import type { Model } from "./models";
import type { Row } from "./select";

const model = (id: string, provider: Model["provider"]): Model => ({ id, provider, name: id, inputPerMTok: 1, outputPerMTok: 1, maxTokens: 1000 });
const models = [model("base", "anthropic"), model("fast", "anthropic"), model("cheap", "fireworks"), model("flaky", "fireworks"), model("probe", "fireworks")];

const profile = (id: string, over: Partial<Profile> = {}): Profile => ({
  model: id, n: 12, quality: 0.8, format: 1, recall: undefined, rubric: 0.8, errorRate: 0, p50LatencyMs: 10_000, costPerCall: 0.1, meanOutTok: 1000,
  source: "full", graded: true, p90LatencyMs: 15_000, maxLatencyMs: 20_000, spread: 0, defectQuality: undefined, cleanQuality: undefined, defectRubric: undefined, cleanRubric: undefined, ...over,
});

const data = (profiles: Profile[]): AgentData => ({ agent: "a", role: "reviewer", baseline: "base", reference: 0.8, profiles, incomplete: [] });
const pick = (d: AgentData, pool: Parameters<typeof pickWinner>[2], p: Parameters<typeof pickWinner>[3], s?: Parameters<typeof pickWinner>[4]) => pickWinner(d, models, pool, p, s, 0.05).model;

describe("pickWinner", () => {
  const d = data([
    profile("base", { quality: 0.8, p50LatencyMs: 20_000, costPerCall: 0.2 }),
    profile("fast", { quality: 0.78, p50LatencyMs: 8_000, costPerCall: 0.08 }),
    profile("cheap", { quality: 0.76, p50LatencyMs: 30_000, costPerCall: 0.01 }),
  ]);

  test("accuracy is a floor unless it is the primary", () => {
    // reference 0.8, tolerance 0.05: cheap (0.76) clears it, so cost picks it; a 0.7 model would not.
    expect(pick(d, "any", "cost")).toBe("cheap");
    expect(pick(data([...d.profiles, profile("probe", { quality: 0.7, costPerCall: 0.001 })]), "any", "cost")).toBe("cheap");
    expect(pick(d, "any", "speed")).toBe("fast");
    expect(pick(d, "any", "accuracy")).toBe("base");
  });

  test("the provider pool filters candidates but the baseline still sets the floor", () => {
    expect(pick(d, "fireworks", "speed")).toBe("cheap");
    expect(pick(data([profile("base"), profile("cheap", { quality: 0.6 })]), "fireworks", "speed")).toBeUndefined();
  });

  test("a model without graded results can never win, however fast it is", () => {
    const withProbe = data([...d.profiles, profile("probe", { graded: false, source: "fill", p50LatencyMs: 1000, costPerCall: 0.0001 })]);
    expect(pick(withProbe, "any", "speed")).toBe("fast");
    expect(pick(withProbe, "fireworks", "speed")).toBe("cheap");
  });

  test("more than 10 percent errors disqualifies, even when accuracy is the primary", () => {
    const flaky = data([profile("base", { quality: 0.8 }), profile("flaky", { quality: 0.95, errorRate: 0.25 })]);
    expect(pick(flaky, "any", "accuracy")).toBe("base");
  });

  test("the secondary lever decides only among models tied on the primary", () => {
    const close = data([
      profile("base", { p50LatencyMs: 10_000, quality: 0.8 }),
      profile("fast", { p50LatencyMs: 11_000, quality: 0.84 }),
      profile("cheap", { p50LatencyMs: 30_000, quality: 0.95 }),
    ]);
    expect(pick(close, "any", "speed")).toBe("base");
    // fast is within 15% of the fastest p50 and is more accurate, so accuracy breaks the tie. cheap is far slower and stays out.
    expect(pick(close, "any", "speed", "accuracy")).toBe("fast");
  });

  test("reliability ranks error rate first, then p90 latency", () => {
    const r = data([
      profile("base", { errorRate: 0, p90LatencyMs: 40_000 }),
      profile("fast", { errorRate: 0, p90LatencyMs: 20_000 }),
      profile("cheap", { errorRate: 0.08, p90LatencyMs: 5_000 }),
    ]);
    expect(pick(r, "any", "reliability")).toBe("fast");
  });

  test("accuracy first has no floor, so a pool with no acceptable model returns its best and flags it", () => {
    const weak = data([profile("base"), profile("cheap", { quality: 0.6 })]);
    const w = pickWinner(weak, models, "fireworks", "accuracy", undefined, 0.05);
    expect(w).toMatchObject({ model: "cheap", belowFloor: true });
    expect(pickWinner(weak, models, "any", "accuracy", undefined, 0.05)).toMatchObject({ model: "base", belowFloor: false });
  });

  test("it says why nothing qualified", () => {
    const w = pickWinner(data([profile("base"), profile("cheap", { quality: 0.5 })]), models, "fireworks", "speed", undefined, 0.05);
    expect(w.model).toBeUndefined();
    expect(w.note).toContain("closest is cheap");
  });

  test("a secondary equal to the primary is an error", () => {
    expect(() => pickWinner(d, models, "any", "speed", "speed", 0.05)).toThrow();
  });

  test("there are 12 ordered combinations of 4 levers", () => {
    expect(COMBINATIONS).toHaveLength(12);
    expect(COMBINATIONS.every(([p, s]) => p !== s)).toBe(true);
  });
});

describe("profileOf", () => {
  const row = (caseId: string, over: Partial<Row>): Row => ({ model: "m", caseId, format: 1, latencyMs: 1000, inTok: 0, outTok: 0, graderInTok: 0, graderOutTok: 0, failures: [], ...over });
  const kinds = new Map<string, Case["kind"]>([["d1", "defect"], ["c1", "clean"]]);

  test("splits quality by case kind, measures spread between repeats and keeps errored calls out of the latency tail", () => {
    const rows = [
      row("d1", { recall: 1, rubric: 1, latencyMs: 1000 }),
      row("d1", { recall: 0, rubric: 0, latencyMs: 3000 }),
      row("c1", { rubric: 0, latencyMs: 2000 }),
      row("c1", { rubric: 0, format: 0, error: "No output", latencyMs: 90_000 }),
    ];
    const p = profileOf(rows, model("m", "fireworks"), kinds, "fill");
    expect(p.defectQuality).toBeCloseTo(2 / 3); // mean of (1+1+1)/3 and (1+0+0)/3
    expect(p.defectRubric).toBeCloseTo(0.5);
    expect(p.cleanRubric).toBe(0);
    expect(p.spread).toBeCloseTo((2 / 3 + 0.5) / 2); // d1: 1 vs 1/3; c1: 0.5 vs 0
    expect(p.maxLatencyMs).toBe(3000);
    expect(p.graded).toBe(true);
  });

  test("rows without a rubric are not graded", () => {
    expect(profileOf([row("d1", { recall: 1 })], model("m", "fireworks"), kinds, "screen").graded).toBe(false);
  });
});

test("percentile interpolates between the neighbouring samples", () => {
  expect(percentile([10, 20, 30, 40], 0.5)).toBe(25);
  expect(percentile([5], 0.9)).toBe(5);
  expect(percentile([], 0.9)).toBe(0);
});
