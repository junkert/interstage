import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Case } from "./cases";
import { Ledger } from "./ledger";
import type { Model } from "./models";
import type { RunSpec } from "./promptfoo";
import type { Row } from "./select";
import { runStage, stageKey, TransientExhausted } from "./stage";
import { backoffMs, isTransient, worthWaiting } from "./transient";

const model = (id: string): Model => ({ id, provider: "anthropic", name: id, inputPerMTok: null, outputPerMTok: null, maxTokens: 100 });
const kase = (id: string): Case => ({ id, split: "dev", kind: "clean", input: "x", must: [], rubric: "r" });
const row = (m: string, c: string, over: Partial<Row> = {}): Row => ({ model: m, caseId: c, format: 1, latencyMs: 1000, inTok: 10, outTok: 10, graderInTok: 0, graderOutTok: 0, failures: [], ...over });
const limited = (m: string, c: string): Row => row(m, c, { format: 0, error: "API call error: 429 rate_limit_error: usage limit reached" });
/** What the harness writes when a model stopped at its output cap instead of answering (B-23). */
const TRUNCATED = "truncated: stopped at the 16384-token output limit with no answer (finishReason length) — raise maxTokens in evals/models.yaml";

const baseSpec = (dir: string): RunSpec => ({ dir, systemPrompt: "s", cases: [kase("c1"), kase("c2")], models: [model("a"), model("b")], headings: [], repeat: 1, rubric: false, grader: model("g") });

/** A fake provider: returns a good row for every requested pair unless `fail` says that pair is limited on this call number. */
const fake = (fail: (call: number, m: string, c: string) => boolean) => {
  const calls: Array<{ models: string[]; cases: string[] }> = [];
  const run = async (spec: RunSpec): Promise<Row[]> => {
    const n = calls.push({ models: spec.models.map((m) => m.id), cases: spec.cases.map((c) => c.id) });
    return spec.models.flatMap((m) => spec.cases.map((c) => (fail(n, m.id, c.id) ? limited(m.id, c.id) : row(m.id, c.id))));
  };
  return { calls, run };
};

const sleeps: number[] = [];
const sleep = async (ms: number) => void sleeps.push(ms);

describe("isTransient", () => {
  const err = (error: string) => row("a", "c", { error });

  test("throttling, overload, credit and usage limits are transient", () => {
    for (const e of ["API call error: status 429", "overloaded_error", "rate_limit_error", "Your credit balance is too low", "usage limit reached", "fetch failed", "529"]) {
      expect(isTransient(err(e))).toBe(true);
    }
  });

  test("a bad key, a missing model and truncation are not", () => {
    for (const e of ["API call error: invalid x-api-key, status 401, type authentication_error", "API error: 404 Not Found", "No output", TRUNCATED]) {
      expect(isTransient(err(e))).toBe(false);
    }
  });

  test("a grader that hit a limit is transient, but a rubric verdict that mentions timeouts is not", () => {
    expect(isTransient(row("a", "c", { failures: ["rubric: API call error: 429 rate limit"] }))).toBe(true);
    expect(isTransient(row("a", "c", { failures: ["rubric: The response never mentions request timeout handling"] }))).toBe(false);
  });

  test("a limit that resets after the wait budget is not worth waiting for", () => {
    const now = Date.parse("2026-12-13T12:00:00Z");
    const limit = "400 You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.";
    const hours = (h: number) => h * 3_600_000;
    expect(worthWaiting(limit, hours(12), now)).toBe(false);
    expect(worthWaiting(limit, hours(24 * 30), now)).toBe(true);
    expect(worthWaiting("usage limit reached", hours(1), now)).toBe(true); // no reset time given: unknown, so wait
    expect(isTransient(row("a", "c", { error: limit }), hours(12), now)).toBe(false);
  });

  test("backoff grows then holds at 30 minutes", () => {
    expect([0, 1, 2, 3, 4, 5, 9].map(backoffMs)).toEqual([60e3, 120e3, 300e3, 600e3, 900e3, 1800e3, 1800e3]);
  });
});

describe("runStage", () => {
  test("reruns only the pair that hit a limit, keeps every good row, and waits before retrying", async () => {
    sleeps.length = 0;
    const { calls, run } = fake((n, m, c) => n === 1 && m === "b" && c === "c2");
    const ledger = new Ledger(undefined, undefined);
    const rows = await runStage({ spec: baseSpec("/x"), ledger, maxWaitMs: 3_600_000, log: () => {}, run, sleep });
    expect(calls).toEqual([{ models: ["a", "b"], cases: ["c1", "c2"] }, { models: ["b"], cases: ["c2"] }]);
    expect(sleeps).toEqual([60_000]);
    expect(rows).toHaveLength(4);
    expect(rows.some((r) => isTransient(r))).toBe(false);
    expect(ledger.inTok).toBe(50); // 4 rows + 1 retried row, 10 tokens each way
  });

  test("a non-transient failure such as truncation is a result, not a retry", async () => {
    const calls: number[] = [];
    const run = async (spec: RunSpec): Promise<Row[]> => {
      calls.push(1);
      return spec.models.flatMap((m) => spec.cases.map((c) => row(m.id, c.id, { format: 0, truncated: true, error: TRUNCATED })));
    };
    const rows = await runStage({ spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 3_600_000, log: () => {}, run, sleep });
    expect(calls).toHaveLength(1);
    expect(rows.every((r) => r.error === TRUNCATED && r.truncated === true)).toBe(true);
  });

  test("a spend limit that outlasts the wait fails at once, and its rows are not kept for --resume to serve back", async () => {
    sleeps.length = 0;
    const path = join(mkdtempSync(join(tmpdir(), "stage-")), "full.json");
    const limit = "API call error: 400 You have reached your specified API usage limits. You will regain access on 2999-01-01 at 00:00 UTC.";
    const calls: number[] = [];
    const run = async (spec: RunSpec): Promise<Row[]> => {
      calls.push(1);
      return spec.models.flatMap((m) => spec.cases.map((c) => row(m.id, c.id, { format: 0, error: limit })));
    };
    const base = { spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 3_600_000, log: () => {}, sleep };
    await expect(runStage({ ...base, run, checkpoint: { path, key: "k", resume: true } })).rejects.toThrow(/every call in this stage failed/);
    expect(calls).toHaveLength(1);
    expect(sleeps).toEqual([]);
    const saved = JSON.parse(readFileSync(path, "utf8")) as { complete: boolean; rows: Row[] };
    expect(saved).toMatchObject({ complete: false, rows: [] });

    // Once the cause is fixed a resumed run starts clean instead of reusing the failures.
    const healthy = fake(() => false);
    const rows = await runStage({ ...base, run: healthy.run, checkpoint: { path, key: "k", resume: true } });
    expect(healthy.calls).toHaveLength(1);
    expect(rows.some((r) => r.error)).toBe(false);
  });

  test("when limits outlast the wait budget it throws and keeps a partial checkpoint that --resume finishes", async () => {
    sleeps.length = 0;
    const path = join(mkdtempSync(join(tmpdir(), "stage-")), "full.json");
    const key = stageKey("k");
    const stuck = fake((_n, m, c) => m === "b" && c === "c1");
    await expect(
      runStage({ spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 100_000, log: () => {}, run: stuck.run, sleep, checkpoint: { path, key, resume: false } }),
    ).rejects.toBeInstanceOf(TransientExhausted);
    // 60s fits in the 100s budget, the following 120s does not.
    expect(sleeps).toEqual([60_000]);
    const saved = JSON.parse(readFileSync(path, "utf8")) as { complete: boolean; rows: Row[] };
    expect(saved.complete).toBe(false);
    expect(saved.rows.filter((r) => !isTransient(r))).toHaveLength(3);

    // The limit has cleared. Only the one missing pair is run.
    const healthy = fake(() => false);
    const rows = await runStage({ spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 3_600_000, log: () => {}, run: healthy.run, sleep, checkpoint: { path, key, resume: true } });
    expect(healthy.calls).toEqual([{ models: ["b"], cases: ["c1"] }]);
    expect(rows).toHaveLength(4);
    expect(JSON.parse(readFileSync(path, "utf8")).complete).toBe(true);
  });

  test("a completed checkpoint is reused only with resume and only when the key matches", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "stage-")), "s.json");
    const first = fake(() => false);
    const spec = baseSpec("/x");
    const base = { spec, ledger: new Ledger(undefined, undefined), maxWaitMs: 1, log: () => {}, sleep };
    await runStage({ ...base, run: first.run, checkpoint: { path, key: "k1", resume: false } });

    const reuse = fake(() => false);
    await runStage({ ...base, run: reuse.run, checkpoint: { path, key: "k1", resume: true } });
    expect(reuse.calls).toHaveLength(0);

    const fresh = fake(() => false);
    await runStage({ ...base, run: fresh.run, checkpoint: { path, key: "k1", resume: false } });
    expect(fresh.calls).toHaveLength(1); // no --resume: timings come from a new run, not the old one

    const changed = fake(() => false);
    await runStage({ ...base, run: changed.run, checkpoint: { path, key: "k2", resume: true } });
    expect(changed.calls).toHaveLength(1); // the inputs changed, so the old rows do not apply
  });

  test("a grader that hit a limit triggers a retry of that pair", async () => {
    sleeps.length = 0;
    let n = 0;
    const run = async (spec: RunSpec): Promise<Row[]> => {
      n++;
      return spec.models.flatMap((m) => spec.cases.map((c) => (n === 1 && m.id === "a" && c.id === "c1" ? row(m.id, c.id, { rubric: 0, failures: ["rubric: API call error: 429 too many requests"] }) : row(m.id, c.id, { rubric: 1 }))));
    };
    const rows = await runStage({ spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 3_600_000, log: () => {}, run, sleep });
    expect(n).toBe(2);
    expect(rows.find((r) => r.model === "a" && r.caseId === "c1")?.rubric).toBe(1);
  });

  test("a pair that promptfoo silently dropped is an error, not an endless wait", async () => {
    const run = async (spec: RunSpec): Promise<Row[]> => spec.models.flatMap((m) => spec.cases.filter((c) => c.id !== "c2").map((c) => row(m.id, c.id)));
    await expect(runStage({ spec: baseSpec("/x"), ledger: new Ledger(undefined, undefined), maxWaitMs: 3_600_000, log: () => {}, run, sleep })).rejects.toThrow(/no result for 2/);
  });
});
