import { describe, expect, test } from "bun:test";
import { csvLine, locate, recordsFromResults } from "./export";

describe("csvLine", () => {
  test("quotes cells with commas, quotes and line breaks, and leaves plain cells alone", () => {
    expect(csvLine(["a", 1, true, undefined, "x,y", 'say "hi"', "two\nlines"])).toBe('a,1,true,,"x,y","say ""hi""","two\nlines"');
  });
});

describe("locate", () => {
  test("reads the agent and stage out of each of the three directory layouts", () => {
    expect(locate(["runs", "2026-12-13T16-14-46-151Z", "kessler", "full"])).toEqual({ agent: "kessler", stage: "full" });
    expect(locate(["runs", "2026-12-13T16-14-46-151Z", "kessler", "full", "retry-0-0"])).toEqual({ agent: "kessler", stage: "full/retry-0-0" });
    expect(locate(["runs", "2026-12-18T19-24-07-000Z", "fill", "kessler", "haiku"])).toEqual({ agent: "kessler", stage: "fill/haiku" });
    expect(locate(["optimize", "pogo", "holdout-best"])).toEqual({ agent: "pogo", stage: "holdout-best" });
  });
});

describe("recordsFromResults", () => {
  const result = (over: Record<string, unknown> = {}) => ({
    provider: { id: "anthropic:messages:x", label: "haiku" },
    testCase: { description: "pogo-defect-1" },
    repeatIndex: 1,
    latencyMs: 1234,
    success: false,
    failureReason: 1,
    response: { output: "the answer", tokenUsage: { prompt: 10, completion: 20 } },
    gradingResult: { componentResults: [{ pass: false, reason: "missed T3", assertion: { metric: "rubric", type: "llm-rubric" } }, { pass: true, reason: "", assertion: { type: "icontains" } }] },
    ...over,
  });

  test("keeps the answer, the tokens and each assertion's reason, and drops the prompt and inputs", () => {
    const [r] = recordsFromResults({ results: { results: [result({ prompt: "HUGE", vars: { input: "HUGE" } })] } }, ["runs", "t", "pogo", "full"]);
    expect(r).toMatchObject({ agent: "pogo", stage: "full", model: "haiku", caseId: "pogo-defect-1", repeat: 1, output: "the answer", inTok: 10, outTok: 20, failureReason: 1 });
    expect(r?.graded).toEqual([{ metric: "rubric", pass: false, reason: "missed T3" }, { metric: "icontains", pass: true, reason: "" }]);
    expect(JSON.stringify(r)).not.toContain("HUGE");
  });

  test("skips malformed entries and unexpected files instead of guessing", () => {
    expect(recordsFromResults({ results: { results: [null, "x", 3] } }, ["runs", "t", "a", "full"])).toEqual([]);
    expect(recordsFromResults({ nothing: true }, ["runs", "t", "a", "full"])).toEqual([]);
    expect(recordsFromResults(null, ["runs", "t", "a", "full"])).toEqual([]);
  });
});
