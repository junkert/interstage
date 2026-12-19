import { describe, expect, test } from "bun:test";
import type { Model } from "./models";
import { choose, rollup, screenSurvivors, summarize, type Row, type Stats } from "./select";

const model = (id: string, inP: number, outP: number): Model => ({ id, provider: "fireworks", name: id, inputPerMTok: inP, outputPerMTok: outP, maxTokens: 1000 });

const stat = (m: string, quality: number, costPerCall: number, over: Partial<Stats> = {}): Stats => ({
  model: m, n: 10, quality, format: 1, recall: undefined, rubric: undefined, errorRate: 0, p50LatencyMs: 1000, costPerCall, meanOutTok: 100, ...over,
});

const row = (m: string, over: Partial<Row> = {}): Row => ({
  model: m, caseId: "c", format: 1, latencyMs: 1000, inTok: 1_000_000, outTok: 0, graderInTok: 0, graderOutTok: 0, failures: [], ...over,
});

describe("summarize", () => {
  test("averages only the components a row carries and prices generation tokens", () => {
    const m = model("a", 2, 10);
    const [s] = summarize([row("a", { recall: 0 }), row("a", { recall: 1, rubric: 1, outTok: 1_000_000 })], [m]);
    // row 1: mean(1, 0) = 0.5; row 2: mean(1, 1, 1) = 1
    expect(s?.quality).toBeCloseTo(0.75);
    expect(s?.recall).toBeCloseTo(0.5);
    expect(s?.costPerCall).toBeCloseTo((2 + (2 + 10)) / 2);
  });

  test("an errored row cannot lift the mean: it arrives with every applicable component at 0", () => {
    const [s] = summarize([row("a", { format: 0, recall: 0, rubric: 0, error: "429" }), row("a", { recall: 1, rubric: 1 })], [model("a", 0, 0)]);
    expect(s?.quality).toBeCloseTo(0.5);
    expect(s?.errorRate).toBe(0.5);
  });
});

describe("choose", () => {
  const base = stat("opus", 0.9, 1.0, { p50LatencyMs: 6000 });

  test("speed: the fastest model within tolerance of the baseline, whatever it costs", () => {
    // a (0.88) and b (0.86) are within 0.05 of 0.90; c (0.70) is fastest but out of tolerance; d is eligible but slower than b.
    const c = choose(
      [base, stat("a", 0.88, 5, { p50LatencyMs: 2500 }), stat("b", 0.86, 9, { p50LatencyMs: 1200 }), stat("c", 0.7, 0.01, { p50LatencyMs: 300 }), stat("d", 0.9, 0.1, { p50LatencyMs: 4000 })],
      "opus", 0.05, "speed",
    );
    expect(c.model).toBe("b");
    expect(c.eligible.sort()).toEqual(["a", "b", "d", "opus"]);
  });

  test("accuracy: the highest quality among eligible models, fastest on a tie", () => {
    const c = choose(
      [base, stat("a", 0.95, 1, { p50LatencyMs: 5000 }), stat("b", 0.95, 1, { p50LatencyMs: 2000 }), stat("c", 0.86, 1, { p50LatencyMs: 100 })],
      "opus", 0.05, "accuracy",
    );
    expect(c.model).toBe("b");
  });

  test("cost: the cheapest eligible model", () => {
    const c = choose([base, stat("a", 0.88, 0.3, { p50LatencyMs: 900 }), stat("b", 0.87, 0.1, { p50LatencyMs: 9000 })], "opus", 0.05, "cost");
    expect(c.model).toBe("b");
  });

  test("speed: with unpriced models (cost 0 everywhere) latency still decides", () => {
    const c = choose([stat("opus", 0.9, 0, { p50LatencyMs: 6000 }), stat("fast", 0.89, 0, { p50LatencyMs: 900 })], "opus", 0.05, "speed");
    expect(c.model).toBe("fast");
  });

  test("a model just outside tolerance is not eligible, however fast", () => {
    const c = choose([base, stat("a", 0.84, 0.1, { p50LatencyMs: 10 })], "opus", 0.05, "speed");
    expect(c.model).toBe("opus");
    expect(c.eligible).toEqual(["opus"]);
  });

  test("a fast model with provider errors is not eligible even at full quality", () => {
    const c = choose([base, stat("flaky", 0.95, 0.05, { errorRate: 0.3, p50LatencyMs: 10 })], "opus", 0.05, "speed");
    expect(c.model).toBe("opus");
  });

  test("throws when the baseline was not measured", () => {
    expect(() => choose([stat("a", 1, 1)], "opus", 0.05, "speed")).toThrow(/baseline/);
  });
});

describe("screenSurvivors", () => {
  test("always keeps the baseline, then the best keep scorers, skipping error-heavy models", () => {
    const s = [stat("base", 0.2, 1), stat("x", 0.9, 0.5), stat("y", 0.8, 0.2), stat("z", 0.7, 0.1), stat("bad", 1, 0.1, { errorRate: 0.5 })];
    expect(screenSurvivors(s, "base", 2)).toEqual(["base", "x", "y"]);
  });
});

describe("rollup", () => {
  const input = (agent: string, eligible: string[], stats: Stats[]) => ({ agent, stats, choice: { model: eligible[0] as string, eligible, reason: "" } });

  test("speed: picks the model with the lowest summed latency among those eligible for every agent", () => {
    const a = input("pogo", ["opus", "m1", "m2"], [stat("opus", 1, 1, { p50LatencyMs: 9000 }), stat("m1", 1, 1, { p50LatencyMs: 500 }), stat("m2", 1, 1, { p50LatencyMs: 3000 })]);
    const b = input("kessler", ["opus", "m2"], [stat("opus", 1, 1, { p50LatencyMs: 9000 }), stat("m2", 1, 1, { p50LatencyMs: 2000 })]);
    // m1 is fastest but not eligible for kessler.
    expect(rollup("reviewer", "opus", [a, b], "speed").model).toBe("m2");
  });

  test("keeps the baseline when no model is eligible for all", () => {
    const a = input("pogo", ["m1"], [stat("m1", 1, 0.1)]);
    const b = input("kessler", ["m2"], [stat("m2", 1, 0.1)]);
    const r = rollup("reviewer", "opus", [a, b], "speed");
    expect(r.model).toBe("opus");
    expect(r.reason).toMatch(/keeping opus/);
  });
});
