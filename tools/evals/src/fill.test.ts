import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { extraPath, fillAll, pairsOf, parsePlan, recordSpend, spentSoFar, type FillPair } from "./fill";
import { Ledger } from "./ledger";
import type { Model, ModelsFile } from "./models";
import type { RunSpec } from "./promptfoo";
import type { Row } from "./select";

const plan = (yaml: string) => parsePlan(yaml, "plan.yaml");

describe("parsePlan", () => {
  test("expands each run into the cross product of its agents and models", () => {
    const pairs = pairsOf(plan("runs:\n  - { agents: [a, b], models: [x, y], repeat: 2, grade: true }\n  - { agents: [c], models: [x], repeat: 1, grade: false }"));
    expect(pairs.map((p) => `${p.agent}/${p.model}/${p.repeat}/${p.grade}`)).toEqual(["a/x/2/true", "a/y/2/true", "b/x/2/true", "b/y/2/true", "c/x/1/false"]);
  });

  test("a pair in two runs is rejected, because its settings would be ambiguous", () => {
    expect(() => pairsOf(plan("runs:\n  - { agents: [a], models: [x], repeat: 1, grade: true }\n  - { agents: [a], models: [x], repeat: 2, grade: false }"))).toThrow("a/x");
  });

  test.each([
    ["no runs", "runs: []"],
    ["a repeat of 0", "runs:\n  - { agents: [a], models: [x], repeat: 0, grade: true }"],
    ["grade as text", "runs:\n  - { agents: [a], models: [x], repeat: 1, grade: yes please }"],
    ["an empty model list", "runs:\n  - { agents: [a], models: [], repeat: 1, grade: true }"],
  ])("rejects %s", (_name, yaml) => {
    expect(() => plan(yaml)).toThrow("plan.yaml");
  });
});

describe("fillAll", () => {
  const realRepo = join(import.meta.dir, "../../..");
  const priced = (id: string): Model => ({ id, provider: "anthropic", name: id, inputPerMTok: 1, outputPerMTok: 1, maxTokens: 100 });
  const file: ModelsFile = { grader: "g", meta: "g", tolerance: 0.05, baseline: {}, models: [priced("haiku"), priced("sonnet"), priced("g")] };

  /** A scratch repo: the real agents and fixtures, an empty state directory, and a sweep result for sonnet on pogo only. */
  const scratch = (): string => {
    const dir = mkdtempSync(join(tmpdir(), "fill-"));
    symlinkSync(join(realRepo, "plugins"), join(dir, "plugins"));
    mkdirSync(join(dir, "evals"));
    symlinkSync(join(realRepo, "evals/cases"), join(dir, "evals/cases"));
    mkdirSync(join(dir, ".interstage/evals/latest"), { recursive: true });
    writeFileSync(join(dir, ".interstage/evals/latest/pogo.json"), JSON.stringify({ agent: "pogo", full: [{ model: "sonnet" }] }));
    return dir;
  };

  /** A fake provider that answers every requested (model, case) once per repeat, graded when the spec asks for a rubric. */
  const fake = () => {
    const specs: RunSpec[] = [];
    const run = async (spec: RunSpec): Promise<Row[]> => {
      specs.push(spec);
      return spec.models.flatMap((m) =>
        spec.cases.flatMap((c) =>
          Array.from({ length: spec.repeat }, (): Row => ({ model: m.id, caseId: c.id, format: 1, recall: 1, ...(spec.rubric ? { rubric: 1 } : {}), latencyMs: 1000, inTok: 1000, outTok: 2000, graderInTok: spec.rubric ? 500 : 0, graderOutTok: spec.rubric ? 100 : 0, failures: [] })),
        ),
      );
    };
    return { specs, run };
  };

  const pair = (agent: string, model: string, over: Partial<FillPair> = {}): FillPair => ({ agent, model, repeat: 2, grade: true, ...over });
  const opts = (repo: string, run: (spec: RunSpec) => Promise<Row[]>, ledger = new Ledger(undefined, 1e9)) => ({ repo, file, ledger, maxWaitMs: 0, log: () => {}, run });

  test("runs every case of a pair for the requested repeats, grades only when asked, and charges the ledger", async () => {
    const repo = scratch();
    const { specs, run } = fake();
    const ledger = new Ledger(undefined, 1e9);
    await fillAll([pair("pogo", "haiku", { repeat: 2, grade: true }), pair("kessler", "haiku", { repeat: 1, grade: false })], opts(repo, run, ledger));
    expect(specs.map((s) => [s.models.map((m) => m.id).join(), s.repeat, s.rubric])).toEqual([["haiku", 2, true], ["haiku", 1, false]]);
    expect(specs.every((s) => s.cases.length === 6)).toBe(true);
    const saved = JSON.parse(readFileSync(extraPath(repo, "pogo", "haiku"), "utf8")) as { complete: boolean; rows: Row[] };
    expect(saved.complete).toBe(true);
    expect(saved.rows).toHaveLength(12);
    // 12 graded rows (1000 in + 2000 out generation, 500 in + 100 out grading) and 6 ungraded rows (1000 in + 2000 out), all at $1 per Mtok.
    expect(ledger.total).toBeCloseTo((12 * 3600 + 6 * 3000) / 1e6);
  });

  test("rerunning the same plan makes no calls, and a pair the sweep already covered is never run", async () => {
    const repo = scratch();
    const first = fake();
    await fillAll([pair("pogo", "haiku")], opts(repo, first.run));
    expect(first.specs).toHaveLength(1);

    const again = fake();
    await fillAll([pair("pogo", "haiku"), pair("pogo", "sonnet")], opts(repo, again.run));
    expect(again.specs).toHaveLength(0);
  });

  test("a different repeat count is a different measurement, so the stored pair is not reused", async () => {
    const repo = scratch();
    await fillAll([pair("pogo", "haiku", { repeat: 1 })], opts(repo, fake().run));
    const again = fake();
    await fillAll([pair("pogo", "haiku", { repeat: 2 })], opts(repo, again.run));
    expect(again.specs).toHaveLength(1);
  });

  test("spend recorded by separate processes adds up, which is what holds a total cap across a loop", () => {
    const repo = scratch();
    expect(spentSoFar(repo)).toBe(0);
    recordSpend(repo, 1.25);
    recordSpend(repo, 0.5);
    expect(spentSoFar(repo)).toBeCloseTo(1.75);
  });

  test("stops before the next pair once the cap is spent, keeping what finished", async () => {
    const repo = scratch();
    const { specs, run } = fake();
    const ledger = new Ledger(0.01, undefined);
    await expect(fillAll([pair("pogo", "haiku"), pair("kessler", "haiku")], opts(repo, run, ledger))).rejects.toThrow("--max-cost");
    expect(specs).toHaveLength(1);
    expect(JSON.parse(readFileSync(extraPath(repo, "pogo", "haiku"), "utf8")).complete).toBe(true);
  });
});
