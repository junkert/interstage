import { describe, expect, test } from "bun:test";
import { validateCase, validateCases, type Case } from "./cases";
import { estimateSweep, tokens } from "./estimate";
import type { Model } from "./models";
import { readResults, toRows } from "./promptfoo";

const defectCase: Case = { id: "d1", split: "dev", kind: "defect", input: "REQ-7 and REQ-9 are listed", must: [{ locator: "REQ-7", description: "vague" }, { locator: "REQ-9", description: "cyclic" }], rubric: "r" };
const cleanCase: Case = { id: "c1", split: "holdout", kind: "clean", input: "all fine", must: [], rubric: "no findings" };

const comp = (metric: string, pass: boolean, extra: Record<string, unknown> = {}) => ({ pass, score: pass ? 1 : 0, reason: pass ? "ok" : `${metric} failed`, assertion: { metric }, ...extra });

const result = (label: string, caseId: string, comps: unknown[] | undefined, over: Record<string, unknown> = {}) => ({
  provider: { label },
  testCase: { description: caseId },
  latencyMs: 1200,
  response: { tokenUsage: { prompt: 500, completion: 80 } },
  gradingResult: comps ? { componentResults: comps } : undefined,
  ...over,
});

describe("toRows", () => {
  test("maps components by metric, averaging recall across locators and reading grader tokens", () => {
    const json = {
      results: {
        results: [
          result("m1", "d1", [
            comp("format", true),
            comp("recall", true),
            comp("recall", false),
            comp("rubric", true, { tokensUsed: { prompt: 300, completion: 90 } }),
          ]),
        ],
      },
    };
    const [r] = toRows(readResults(json), [defectCase], true);
    expect(r).toMatchObject({ model: "m1", caseId: "d1", format: 1, recall: 0.5, rubric: 1, inTok: 500, outTok: 80, graderInTok: 300, graderOutTok: 90 });
    expect(r?.failures).toEqual(["recall: recall failed"]);
  });

  test("clean cases have no recall component; the screen stage has no rubric", () => {
    const json = { results: { results: [result("m1", "c1", [comp("format", true)])] } };
    const [r] = toRows(readResults(json), [cleanCase], false);
    expect(r?.recall).toBeUndefined();
    expect(r?.rubric).toBeUndefined();
  });

  test("a provider error (failureReason 2) scores 0 on every applicable component and keeps the message", () => {
    const json = { results: { results: [result("m1", "d1", undefined, { failureReason: 2, error: "API error: 404 Not Found" })] } };
    const [r] = toRows(readResults(json), [defectCase], true);
    expect(r).toMatchObject({ format: 0, recall: 0, rubric: 0, error: "API error: 404 Not Found" });
  });

  test("a failed assertion is not a provider error even though promptfoo fills `error` with its message", () => {
    // Real promptfoo output: failureReason 1 with error = 'Expected output to contain "REQ-9"'.
    const json = { results: { results: [result("m1", "d1", [comp("format", true), comp("recall", true), comp("recall", false)], { failureReason: 1, error: 'Expected output to contain "REQ-9"' })] } };
    const [r] = toRows(readResults(json), [defectCase], false);
    expect(r?.error).toBeUndefined();
    expect(r).toMatchObject({ format: 1, recall: 0.5 });
  });

  test("a response that stopped at the output cap is named as truncation, not as a provider failure", () => {
    // Real promptfoo output for a reasoning model at max_tokens: no text, `error: "No output"`, finishReason length.
    const json = { results: { results: [result("m1", "d1", undefined, { failureReason: 2, error: "No output", response: { tokenUsage: { prompt: 3000, completion: 16384 }, finishReason: "length" } })] } };
    const [r] = toRows(readResults(json), [defectCase], true);
    expect(r?.truncated).toBe(true);
    expect(r?.error).toMatch(/^truncated: stopped at the 16384-token output limit .*raise maxTokens in evals\/models\.yaml$/);
    expect(r).toMatchObject({ format: 0, recall: 0, rubric: 0, outTok: 16384 });
  });

  test("a truncated answer that still produced text is flagged, and its assertion failure stays out of the error rate", () => {
    const json = { results: { results: [result("m1", "d1", [comp("format", false)], { failureReason: 1, error: 'Expected output to contain "## Result"', response: { tokenUsage: { prompt: 500, completion: 65536 }, finishReason: "length" } })] } };
    const [r] = toRows(readResults(json), [defectCase], false);
    expect(r?.truncated).toBe(true);
    expect(r?.error).toBeUndefined();
    expect(r?.format).toBe(0);
  });

  test("an unknown case id is an error, not a silent drop", () => {
    const json = { results: { results: [result("m1", "ghost", [comp("format", true)])] } };
    expect(() => toRows(readResults(json), [defectCase], false)).toThrow(/unknown case ghost/);
  });

  test("a malformed results file fails loudly", () => {
    expect(() => readResults({ nope: 1 })).toThrow(/results\.results/);
  });
});

describe("cases", () => {
  test("a locator that is not in the input invalidates the case", () => {
    expect(validateCase({ ...defectCase, input: "nothing relevant" }).join()).toMatch(/locator "REQ-7" does not appear/);
  });

  test("clean cases cannot carry must items and defect cases need them", () => {
    expect(validateCase({ ...cleanCase, must: defectCase.must })[0]).toMatch(/clean cases cannot/);
    expect(validateCase({ ...defectCase, must: [] })[0]).toMatch(/need at least one must/);
  });

  test("a file needs both splits", () => {
    expect(validateCases({ agent: "a", reviewed: false, generatedBy: "x", cases: [defectCase] })).toContain("no holdout cases");
  });
});

describe("estimateSweep", () => {
  const m = (id: string, outP: number): Model => ({ id, provider: "fireworks", name: id, inputPerMTok: 1, outputPerMTok: outP, maxTokens: 1000 });
  const base = m("base", 10);
  const models = [base, m("cheap", 1), m("mid", 2)];

  test("counts screen calls plus full-stage generation and grader calls", () => {
    const [line] = estimateSweep([{ agent: "a", systemTokens: 100, caseTokens: [50, 50] }], models, () => base, base, { repeat: 2, keep: 1 });
    // screen: 3 models x 2 cases = 6. full: (baseline + 1 kept) = 2 models x 2 cases x 2 repeats x (generation + grader) = 16.
    expect(line?.calls).toBe(22);
  });

  test("reports no dollar figure while any price is missing", () => {
    const unpriced = { ...m("x", 1), inputPerMTok: null, outputPerMTok: null };
    const [line] = estimateSweep([{ agent: "a", systemTokens: 1, caseTokens: [1] }], [base, unpriced], () => base, base, { repeat: 1, keep: 1 });
    expect(line?.usdMax).toBeUndefined();
  });

  test("tokens rounds chars/4 up", () => {
    expect(tokens("abcde")).toBe(2);
  });
});
